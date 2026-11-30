import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { chicagoDate } from '@/lib/chicagoTime';
import { availabilityResponse, type AvailabilitySlot } from '@/lib/availability';

type Room = { id: string; name: string; type: string; capacity: number };
export async function GET(request: NextRequest) {
  const reservationId = request.nextUrl.searchParams.get('reservationId');
  if (!reservationId) return NextResponse.json({ error: 'reservationId is required' }, { status: 400 });
  try {
    const db = getSupabaseAdmin();
    const { data: reservation, error: fetchError } = await db.from('reservations')
      .select('id, start_time, end_time, requested_room_type, rooms(type)').eq('id', reservationId).single();
    if (fetchError || !reservation) return NextResponse.json({ error: 'Reservation not found' }, { status: 404 });
    const assigned = Array.isArray(reservation.rooms) ? reservation.rooms[0] : reservation.rooms;
    const roomType = reservation.requested_room_type || assigned?.type;
    const args = { p_room_type: roomType, p_start: reservation.start_time, p_end: reservation.end_time, p_exclude: reservationId };
    const [rooms, available, slots] = await Promise.all([
      db.from('rooms').select('id, name, type, capacity').eq('type', roomType),
      db.rpc('available_reservation_rooms', args),
      db.rpc('reservation_availability_slots', args),
    ]);
    for (const result of [rooms, available, slots]) if (result.error) throw result.error;
    const ids = new Set((available.data as Room[]).map(room => room.id));
    const { busySlots } = availabilityResponse(slots.data as AvailabilitySlot[], chicagoDate(reservation.start_time));
    return NextResponse.json({
      reservation: { id: reservation.id, start_time: reservation.start_time, end_time: reservation.end_time, roomType },
      availableRooms: (rooms.data as Room[]).map(room => ({ ...room, available: ids.has(room.id) })),
      busyTimeSlots: busySlots.map(slot => ({ ...slot, roomType })),
    });
  } catch (error) {
    console.error('Error fetching available rooms:', error);
    return NextResponse.json({ error: 'Failed to fetch available rooms' }, { status: 503 });
  }
}
