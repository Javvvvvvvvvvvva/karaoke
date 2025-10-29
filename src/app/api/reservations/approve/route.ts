import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { createCalendarEvent } from '@/lib/googleCalendar';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reservationId } = body;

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

    // 구글 캘린더에 이벤트 생성
    try {
      const eventSummary = `Karaoke Reservation - ${reservation.name}`;
      const eventDescription = `
Room: ${(reservation.rooms as any)?.name || 'Unknown'}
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

      return NextResponse.json({
        success: true,
        reservation: {
          ...reservation,
          status: 'approved',
          calendar_event_id: calendarEvent.id,
        },
        calendarEvent,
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

