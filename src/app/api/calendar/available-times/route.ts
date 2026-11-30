import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { addCalendarDays, chicagoLocalToDate } from '@/lib/chicagoTime';
import { availabilityResponse, type AvailabilitySlot } from '@/lib/availability';

// Keep the existing URL for clients; Google Calendar is not an availability source.
export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get('date');
  const roomType = request.nextUrl.searchParams.get('roomType');
  if (!date || !['small', 'large'].includes(roomType || '')) {
    return NextResponse.json({ error: 'A date and valid roomType are required' }, { status: 400 });
  }
  let start: string;
  let end: string;
  try {
    // A business day includes next-day midnight bookings, without mixing in
    // early-morning bookings belonging to the previous business day.
    start = chicagoLocalToDate(date, '06:00').toISOString();
    end = chicagoLocalToDate(addCalendarDays(date, 1), '06:00').toISOString();
  } catch {
    return NextResponse.json({ error: 'Invalid date' }, { status: 400 });
  }
  try {
    const { data, error } = await getSupabaseAdmin().rpc('reservation_availability_slots', {
      p_room_type: roomType, p_start: start, p_end: end,
    });
    if (error) throw error;
    if (!data?.length) throw new Error('No rooms configured');
    return NextResponse.json({ date, roomType, ...availabilityResponse(data as AvailabilitySlot[], date) });
  } catch (error) {
    console.error('Error fetching DB availability:', error);
    return NextResponse.json({ error: 'Unable to check availability. Please try again.' }, { status: 503 });
  }
}
