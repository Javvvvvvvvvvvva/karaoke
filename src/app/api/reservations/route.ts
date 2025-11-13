import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getGoogleCalendarClient } from '@/lib/googleCalendar';
import { sendNewReservationNotification, sendReservationConfirmation } from '@/lib/email';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const date = searchParams.get('date');

    const supabaseAdmin = getSupabaseAdmin();

    let query = supabaseAdmin
      .from('reservations')
      .select('*, rooms(*)')
      .order('created_at', { ascending: false });

    // 상태 필터링
    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    // 날짜 필터링
    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);

      query = query
        .gte('start_time', startOfDay.toISOString())
        .lte('start_time', endOfDay.toISOString());
    }

    const { data: reservations, error } = await query;

    if (error) {
      throw error;
    }

    return NextResponse.json({ reservations: reservations || [] });
  } catch (error: any) {
    console.error('Error fetching reservations:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reservations', details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      name, 
      phone, 
      email, 
      dob, 
      notes, 
      start_time, 
      end_time, 
      guests, 
      requested_room_type 
    } = body;

    // 필수 필드 검증
    if (!name || !phone || !dob || !start_time || !end_time || !guests || !requested_room_type) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // room type 검증
    if (!['small', 'large'].includes(requested_room_type)) {
      return NextResponse.json(
        { error: 'Invalid room type. Must be "small" or "large"' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 1. 시간대에 겹치는 DB 예약 확인 (pending만 - approved는 구글 캘린더에 있음)
    const { data: overlappingReservations, error: overlapErr } = await supabaseAdmin
      .from('reservations')
      .select('id, requested_room_type, rooms(type)')
      .in('status', ['pending'])
      .lt('start_time', end_time)
      .gt('end_time', start_time);

    if (overlapErr) {
      throw overlapErr;
    }

    const sameTypeReservationsCount = (overlappingReservations || []).filter((r: any) => {
      const rType = r.requested_room_type || r.rooms?.type;
      return rType === requested_room_type;
    }).length;

    // 2. 구글 캘린더에서 같은 시간대 확인
    let calendarSameTypeCount = 0;
    try {
      const { calendar } = getGoogleCalendarClient();
      const resp = await calendar.events.list({
        calendarId: process.env.GOOGLE_CALENDAR_ID || 'primary',
        timeMin: new Date(start_time).toISOString(),
        timeMax: new Date(end_time).toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        timeZone: 'America/Chicago',
      });

      // 이벤트 설명에서 room type 파싱
      const regex = /Room:\s*(.+?)\s*\((small|large)\)/i;
      calendarSameTypeCount = (resp.data.items || []).filter((ev) => {
        const match = (ev.description || ev.summary || '').match(regex);
        const evType = (match?.[2] || '').toLowerCase();
        return evType === requested_room_type;
      }).length;
    } catch (calErr) {
      console.error('Error checking Google Calendar:', calErr);
      // 구글 캘린더 에러가 있어도 계속 진행 (선택사항: 여기서 에러를 던질 수도 있음)
    }

    // 3. capacity 체크
    const capacityByType: Record<string, number> = { small: 3, large: 1 };
    const capacity = capacityByType[requested_room_type] ?? 1;
    const totalCount = sameTypeReservationsCount + calendarSameTypeCount;

    if (totalCount >= capacity) {
      return NextResponse.json(
        { 
          error: `해당 시간대에 ${requested_room_type === 'small' ? '소형' : '대형'} 방이 모두 예약되었습니다. (현재: ${totalCount}/${capacity})`,
          details: {
            capacity,
            currentReservations: sameTypeReservationsCount,
            calendarEvents: calendarSameTypeCount,
            total: totalCount,
          }
        },
        { status: 409 }
      );
    }

    // 4. 예약 생성
    const { data: newReservation, error: insertErr } = await supabaseAdmin
      .from('reservations')
      .insert({
        name,
        phone,
        email,
        dob,
        notes,
        start_time,
        end_time,
        guests,
        requested_room_type,
        status: 'pending',
        source: 'web',
      })
      .select('*, rooms(*)')
      .single();

    if (insertErr) {
      throw insertErr;
    }

    // 이메일 전송 (비동기, 실패해도 예약은 성공으로 처리)
    try {
      const startDateTime = new Date(start_time);
      const endDateTime = new Date(end_time);
      const durationHours = (endDateTime.getTime() - startDateTime.getTime()) / (1000 * 60 * 60);
      
      // 관리자에게 알림 이메일 전송
      await sendNewReservationNotification({
        reservationId: newReservation.id,
        customerName: name,
        customerPhone: phone,
        customerEmail: email,
        date: start_time.split('T')[0],
        startTime: startDateTime.toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: false,
          timeZone: 'America/Chicago'
        }),
        endTime: endDateTime.toLocaleTimeString('en-US', { 
          hour: '2-digit', 
          minute: '2-digit',
          hour12: false,
          timeZone: 'America/Chicago'
        }),
        duration: `${durationHours} ${durationHours === 1 ? 'hour' : 'hours'}`,
        guests,
        roomType: requested_room_type,
        notes,
      });

      // 고객에게 확인 이메일 전송
      if (email) {
        await sendReservationConfirmation({
          reservationId: newReservation.id,
          customerName: name,
          customerPhone: phone,
          customerEmail: email,
          date: start_time.split('T')[0],
          startTime: startDateTime.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: false,
            timeZone: 'America/Chicago'
          }),
          endTime: endDateTime.toLocaleTimeString('en-US', { 
            hour: '2-digit', 
            minute: '2-digit',
            hour12: false,
            timeZone: 'America/Chicago'
          }),
          duration: `${durationHours} ${durationHours === 1 ? 'hour' : 'hours'}`,
          guests,
          roomType: requested_room_type,
          notes,
        });
      }
    } catch (emailError) {
      // 이메일 전송 실패해도 예약은 성공으로 처리
      console.error('Error sending notification emails:', emailError);
    }

    return NextResponse.json({ 
      reservation: newReservation,
      message: '예약이 성공적으로 생성되었습니다.'
    }, { status: 201 });

  } catch (error: any) {
    console.error('Error creating reservation:', error);
    return NextResponse.json(
      { error: 'Failed to create reservation', details: error.message },
      { status: 500 }
    );
  }
}

