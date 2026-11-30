import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { createCalendarEvent } from '@/lib/googleCalendar';

export async function POST(request: NextRequest) {
  try {
    const { reservationId, roomId } = await request.json();
    if (!reservationId || !roomId) {
      return NextResponse.json({ error: 'reservationId and roomId are required' }, { status: 400 });
    }
    const db = getSupabaseAdmin();
    // Atomically check availability, assign the room and approve BEFORE syncing.
    const { data, error } = await db.rpc('approve_reservation_safe', {
      p_reservation_id: reservationId, p_room_id: roomId,
    });
    if (error) {
      if (error.code === '23P01' || error.code === '22023') {
        return NextResponse.json({ error: error.message }, { status: 409 });
      }
      throw error;
    }
    const reservation = data?.[0];
    if (!reservation) {
      return NextResponse.json({ error: 'Reservation not found or no longer pending' }, { status: 409 });
    }
    // Calendar is an output only. Its failure must not undo a valid DB booking.
    try {
      const { data: room, error: roomError } = await db.from('rooms').select('id, name, type').eq('id', roomId).single();
      if (roomError) throw roomError;
      const calendarEvent = await createCalendarEvent(
        `Karaoke Reservation - ${reservation.name} (${reservation.guests} guests)`,
        `Room: ${room.name} (${room.type})\nGuests: ${reservation.guests}\nPhone: ${reservation.phone}\n${reservation.notes || ''}`,
        reservation.start_time, reservation.end_time, reservation.email || undefined,
      );
      const { error: syncError } = await db.from('reservations')
        .update({ calendar_event_id: calendarEvent.id }).eq('id', reservation.id);
      if (syncError) throw syncError;
      return NextResponse.json({ success: true, reservation: { ...reservation, calendar_event_id: calendarEvent.id }, assignedRoom: room, calendarEvent });
    } catch (calendarError) {
      console.error('Reservation approved; calendar sync failed:', calendarError);
      return NextResponse.json({ success: true, reservation, warning: 'Reservation approved, but calendar synchronization needs attention.' });
    }
  } catch (error) {
    console.error('Error approving reservation:', error);
    return NextResponse.json({ error: 'Failed to approve reservation' }, { status: 500 });
  }
}
