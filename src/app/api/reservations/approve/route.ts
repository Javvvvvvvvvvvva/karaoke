import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { createCalendarEvent, getGoogleCalendarClient } from '@/lib/googleCalendar';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reservationId, roomId } = body as { reservationId?: string; roomId?: string };

    if (!reservationId) {
      return NextResponse.json(
        { error: 'Reservation ID is required' },
        { status: 400 }
      );
    }

    // roomId must be provided per business rule
    if (!roomId) {
      return NextResponse.json(
        { error: 'roomId is required to approve a reservation' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 예약 정보 조회 (rooms 정보 포함)
    const { data: reservation, error: fetchError } = await supabaseAdmin
      .from('reservations')
      .select('*, rooms(*)')
      .eq('id', reservationId)
      .single();

    if (fetchError || !reservation) {
      return NextResponse.json(
        { error: 'Reservation not found' },
        { status: 404 }
      );
    }

    // 이미 승인된 예약인지 확인
    if (reservation.status === 'approved') {
      return NextResponse.json(
        { error: 'Reservation is already approved' },
        { status: 400 }
      );
    }

    // 선택된 방 검증 및 할당 가능 여부 체크 (옵션)
    let assignedRoom: any | null = null;
    if (roomId) {
      // 1) 방 존재 및 타입 일치 확인
      const { data: room, error: roomErr } = await supabaseAdmin
        .from('rooms')
        .select('id, name, type')
        .eq('id', roomId)
        .single();

      if (roomErr || !room) {
        return NextResponse.json({ error: 'Selected room not found' }, { status: 400 });
      }

      // 2) 같은 타입의 용량(capacity) 검증: pending+approved 합산으로 30분 슬롯이 꽉 찼는지 확인
      const { data: concurrentTypeReservations, error: typeErr } = await supabaseAdmin
        .from('reservations')
        .select('id, start_time, end_time, status, room_id, requested_room_type, rooms(type)')
        .lt('start_time', reservation.end_time)
        .gt('end_time', reservation.start_time)
        .in('status', ['pending', 'approved'])
        // exclude current reservation to avoid off-by-one capacity block
        .neq('id', reservationId);

      if (typeErr) {
        throw typeErr;
      }

      let sameTypeCount = (concurrentTypeReservations || []).filter((r: any) => {
        const rType = r.requested_room_type || (r.rooms as any)?.type;
        return rType === room.type;
      }).length;

      // Include Google Calendar events for capacity check
      try {
        const { calendar } = getGoogleCalendarClient();
        const timeMin = new Date(reservation.start_time).toISOString();
        const timeMax = new Date(reservation.end_time).toISOString();
        const resp = await calendar.events.list({
          calendarId: process.env.GOOGLE_CALENDAR_ID || 'primary',
          timeMin,
          timeMax,
          singleEvents: true,
          orderBy: 'startTime',
          timeZone: 'America/Chicago',
        });
        const regex = /Room:\s*(.+?)\s*\((small|large)\)/i;
        const calSameType = (resp.data.items || []).filter((ev) => {
          const match = (ev.description || ev.summary || '').match(regex);
          const evType = (match?.[2] || '').toLowerCase();
          return evType === room.type;
        }).length;
        sameTypeCount += calSameType;
      } catch (_) {
        // ignore missing calendar credentials
      }
      const capacityByType: Record<string, number> = { small: 3, large: 1 };
      const capacity = capacityByType[room.type] ?? 1;
      if (sameTypeCount >= capacity) {
        return NextResponse.json({ error: 'Time window is at capacity for this room type' }, { status: 409 });
      }

      // 3) 선택된 방에 직접 겹치는 예약이 있는지 확인 (pending+approved)
      const { data: conflicts, error: conflictErr } = await supabaseAdmin
        .from('reservations')
        .select('id')
        .eq('room_id', roomId)
        .in('status', ['pending', 'approved'])
        .lt('start_time', reservation.end_time)
        .gt('end_time', reservation.start_time);

      if (conflictErr) {
        throw conflictErr;
      }

      if ((conflicts || []).length > 0) {
        return NextResponse.json(
          { error: 'Selected room is not available for the requested time window' },
          { status: 409 }
        );
      }

      assignedRoom = room;
    }

    // 구글 캘린더에 이벤트 생성
    try {
      const eventSummary = `Karaoke Reservation - ${reservation.name} (${reservation.guests} ${reservation.guests === 1 ? 'guest' : 'guests'})`;
      const eventDescription = `
Room: ${assignedRoom?.name || (reservation.rooms as any)?.name || 'Unknown'} (${assignedRoom?.type || (reservation.rooms as any)?.type || 'unknown'})
Guests: ${reservation.guests}
Phone: ${reservation.phone}
${reservation.email ? `Email: ${reservation.email}` : ''}
${reservation.notes ? `Notes: ${reservation.notes}` : ''}
      `.trim();

      const calendarEvent = await createCalendarEvent(
        eventSummary,
        eventDescription,
        reservation.start_time,
        reservation.end_time,
        reservation.email || undefined
      );

      // 예약 상태 업데이트 및 구글 캘린더 이벤트 ID 저장
      const updatePayload: Record<string, any> = {
        status: 'approved',
        calendar_event_id: calendarEvent.id,
      };
      if (roomId) {
        updatePayload.room_id = roomId;
      }

      const { data: updatedRows, error: updateError } = await supabaseAdmin
        .from('reservations')
        .update(updatePayload)
        .eq('id', reservationId)
        .select('*, rooms(*)');

      if (updateError) {
        throw updateError;
      }

      return NextResponse.json({
        success: true,
        reservation: (updatedRows && updatedRows[0]) || {
          ...reservation,
          status: 'approved',
          calendar_event_id: calendarEvent.id,
          ...(roomId ? { room_id: roomId } : {}),
        },
        calendarEvent,
        assignedRoom: assignedRoom || (updatedRows && (updatedRows[0] as any)?.rooms) || null,
        message: reservation.email 
          ? 'Reservation approved and added to Google Calendar. (Attendee invitation email sent)'
          : 'Reservation approved and added to Google Calendar. (No email provided, attendee invitation not sent)',
      });
    } catch (calendarError: any) {
      console.error('Error creating calendar event:', calendarError);
      
      // 캘린더 생성 실패해도 예약은 승인 처리
      if (calendarError.message?.includes('Missing Google Calendar credentials')) {
        const { error: updateError } = await supabaseAdmin
          .from('reservations')
          .update({ status: 'approved' })
          .eq('id', reservationId);

        if (updateError) {
          throw updateError;
        }

        return NextResponse.json({
          success: true,
          reservation: {
            ...reservation,
            status: 'approved',
          },
          warning: 'Reservation approved but Google Calendar event not created',
        });
      }

      throw calendarError;
    }
  } catch (error: any) {
    console.error('Error approving reservation:', error);
    return NextResponse.json(
      { error: 'Failed to approve reservation', details: error.message },
      { status: 500 }
    );
  }
}
