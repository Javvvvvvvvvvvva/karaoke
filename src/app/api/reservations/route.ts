import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendNewReservationNotification, sendReservationConfirmation } from '@/lib/email';
import { getAdvanceBookingErrorMessage, isReservationStartBookableFromIso } from '@/lib/reservationTiming';
import { getPhoneValidationErrorMessage, isValidPhoneNumber, normalizePhoneDigits } from '@/lib/contactValidation';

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

    // 날짜 필터링 (Chicago 시간대 기준)
    if (date) {
      // Chicago 시간 기준으로 해당 날짜의 00:00:00 ~ 23:59:59
      const startOfDay = `${date}T00:00:00-06:00`; // CST로 가정 (CST/CDT 자동 처리됨)
      const endOfDay = `${date}T23:59:59-06:00`;
      // UTC로 변환
      const startOfDayUtc = new Date(startOfDay).toISOString();
      const endOfDayUtc = new Date(endOfDay).toISOString();

      query = query
        .gte('start_time', startOfDayUtc)
        .lte('start_time', endOfDayUtc);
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

    const normalizedPhone = normalizePhoneDigits(phone);
    if (!isValidPhoneNumber(normalizedPhone)) {
      return NextResponse.json(
        { error: getPhoneValidationErrorMessage() },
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

    const startDateMatch = start_time.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
    if (!startDateMatch) {
      return NextResponse.json(
        { error: 'Invalid start time format' },
        { status: 400 }
      );
    }

    if (!isReservationStartBookableFromIso(start_time)) {
      return NextResponse.json(
        { error: getAdvanceBookingErrorMessage() },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 예약 생성: DB 함수로 검사+삽입을 한 트랜잭션에서 수행 (FOR UPDATE 락으로 중복 예약 방지)
    const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc('create_reservation_safe', {
      p_name: name,
      p_phone: normalizedPhone,
      p_email: email ?? null,
      p_dob: dob,
      p_notes: notes ?? null,
      p_start_time: start_time,
      p_end_time: end_time,
      p_guests: guests,
      p_requested_room_type: requested_room_type,
    });

    if (rpcErr) {
      if (rpcErr.message && rpcErr.message.includes('fully booked')) {
        return NextResponse.json(
          {
            error: rpcErr.message || 'This time slot is fully booked. Please try another time.',
            details: { fromDb: true },
          },
          { status: 409 }
        );
      }
      throw rpcErr;
    }

    // RPC returns SETOF → array of one row
    const newReservation = Array.isArray(rpcData) ? rpcData[0] : rpcData;
    if (!newReservation) {
      throw new Error('Reservation was not created');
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
        customerPhone: normalizedPhone,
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
          customerPhone: normalizedPhone,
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
      message: 'Reservation created successfully.'
    }, { status: 201 });

  } catch (error: any) {
    console.error('Error creating reservation:', error);
    return NextResponse.json(
      { error: 'Failed to create reservation', details: error.message },
      { status: 500 }
    );
  }
}

