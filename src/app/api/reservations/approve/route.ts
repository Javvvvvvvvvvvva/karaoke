import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { createCalendarEvent } from '@/lib/googleCalendar';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reservationId, roomId } = body;

    if (!reservationId) {
      return NextResponse.json(
        { error: 'Reservation ID is required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 예약 정보 조회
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

    // roomId가 제공된 경우 해당 방 사용, 없으면 예약된 방 타입에 맞는 사용 가능한 방 찾기
    let assignedRoom = null;
    let roomName = 'Unknown';

    if (roomId) {
      // 지정된 방 조회
      const { data: room, error: roomError } = await supabaseAdmin
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .single();

      if (roomError || !room) {
        return NextResponse.json(
          { error: 'Specified room not found' },
          { status: 404 }
        );
      }

      // 방 타입이 예약과 일치하는지 확인
      const reservationRoomType = (reservation.rooms as any)?.type;
      if (room.type !== reservationRoomType) {
        return NextResponse.json(
          { error: `Room type mismatch. Reservation is for ${reservationRoomType} room, but selected room is ${room.type}` },
          { status: 400 }
        );
      }

      assignedRoom = room;
      roomName = room.name;
      
      // 예약의 room_id 업데이트
      const { error: updateRoomError } = await supabaseAdmin
        .from('reservations')
        .update({ room_id: roomId })
        .eq('id', reservationId);

      if (updateRoomError) {
        return NextResponse.json(
          { error: 'Failed to update reservation room' },
          { status: 500 }
        );
      }
    } else {
      // roomId가 제공되지 않은 경우, 예약된 방 정보 사용
      assignedRoom = reservation.rooms as any;
      roomName = (reservation.rooms as any)?.name || 'Unknown';
    }

    // 구글 캘린더에 이벤트 생성
    try {
      const eventSummary = `Karaoke Reservation - ${reservation.name}`;
      const eventDescription = `
Room: ${roomName}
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
      const { error: updateError } = await supabaseAdmin
        .from('reservations')
        .update({
          status: 'approved',
          calendar_event_id: calendarEvent.id,
        })
        .eq('id', reservationId);

      if (updateError) {
        throw updateError;
      }

      // 업데이트된 예약 정보 다시 조회 (room_id 변경 반영)
      const { data: updatedReservation } = await supabaseAdmin
        .from('reservations')
        .select('*, rooms(*)')
        .eq('id', reservationId)
        .single();

      return NextResponse.json({
        success: true,
        reservation: updatedReservation || {
          ...reservation,
          status: 'approved',
          calendar_event_id: calendarEvent.id,
          room_id: assignedRoom?.id || reservation.room_id,
        },
        calendarEvent,
        assignedRoom: assignedRoom ? {
          id: assignedRoom.id,
          name: assignedRoom.name,
          type: assignedRoom.type,
        } : null,
      });
    } catch (calendarError: any) {
      console.error('Error creating calendar event:', calendarError);
      
      // 캘린더 생성 실패해도 예약은 승인 처리 (환경 변수 없을 경우 대비)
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
          warning: 'Reservation approved but Google Calendar event not created (credentials not configured)',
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

