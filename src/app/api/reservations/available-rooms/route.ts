import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getGoogleCalendarClient } from '@/lib/googleCalendar';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const reservationId = searchParams.get('reservationId');

    if (!reservationId) {
      return NextResponse.json({ error: 'reservationId is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();

    // Fetch reservation info including room type
    const { data: reservation, error: resErr } = await supabase
      .from('reservations')
      .select('id, start_time, end_time, requested_room_type, rooms(type)')
      .eq('id', reservationId)
      .single();

    if (resErr || !reservation) {
      return NextResponse.json({ error: 'Reservation not found' }, { status: 404 });
    }

    const roomType = ((reservation as any)?.requested_room_type || (reservation as any)?.rooms?.type) as 'small' | 'large' | undefined;

    if (!roomType) {
      return NextResponse.json({ error: 'Reservation does not have a room type' }, { status: 400 });
    }

    // Get all rooms of this type
    const { data: rooms, error: roomsErr } = await supabase
      .from('rooms')
      .select('id, name, type, capacity')
      .eq('type', roomType);

    if (roomsErr) {
      throw roomsErr;
    }

    const roomIds = (rooms || []).map((r) => r.id);

    if (roomIds.length === 0) {
      return NextResponse.json({
        reservation: {
          id: reservation.id,
          start_time: reservation.start_time,
          end_time: reservation.end_time,
          roomType,
        },
        availableRooms: [],
        busyTimeSlots: [],
      });
    }

    // 1) Find overlapping pending+approved reservations ASSIGNED to one of these rooms (for direct room conflicts)
    const { data: overlapsAssigned, error: ovErr } = await supabase
      .from('reservations')
      .select('id, room_id, start_time, end_time, status, requested_room_type, rooms(type)')
      .in('room_id', roomIds)
      .in('status', ['pending', 'approved'])
      .lt('start_time', reservation.end_time)
      .gt('end_time', reservation.start_time)
      .neq('id', reservationId);

    if (ovErr) {
      throw ovErr;
    }

    // 2) Find overlapping pending+approved reservations of the SAME TYPE (even if room is not assigned yet)
    const { data: overlapsSameType, error: ovTypeErr } = await supabase
      .from('reservations')
      .select('id, start_time, end_time, status, requested_room_type, rooms(type)')
      .lt('start_time', reservation.end_time)
      .gt('end_time', reservation.start_time)
      .in('status', ['pending', 'approved'])
      .neq('id', reservationId);

    if (ovTypeErr) {
      throw ovTypeErr;
    }

    // Build 30-min busy slots for the reservation window based on type capacity
    const capacityByType: Record<string, number> = { small: 3, large: 1 };
    const capacity = capacityByType[roomType] ?? 1;

    const start = new Date(reservation.start_time);
    const end = new Date(reservation.end_time);
    const floorTo30 = (d: Date) => {
      const t = new Date(d);
      t.setSeconds(0, 0);
      const m = t.getMinutes();
      t.setMinutes(m - (m % 30));
      return t;
    };
    const ceilTo30 = (d: Date) => {
      const t = new Date(d);
      t.setSeconds(0, 0);
      const m = t.getMinutes();
      const add = m % 30 === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0 ? 0 : 30 - (m % 30);
      t.setMinutes(m + add);
      return t;
    };
    const windowStart = floorTo30(start);
    const windowEnd = ceilTo30(end);
    const slots: Array<{ start: Date; end: Date }> = [];
    for (let t = new Date(windowStart); t < windowEnd; t = new Date(t.getTime() + 30 * 60 * 1000)) {
      const slotEnd = new Date(t.getTime() + 30 * 60 * 1000);
      slots.push({ start: new Date(t), end: slotEnd });
    }

    const chicagoFmt = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Chicago',
    });

    const overlapsArr = overlapsSameType || [];

    // 3) Include Google Calendar events for the same type
    let calendarEvents: Array<{ start: Date; end: Date; type: string }> = [];
    try {
      const { calendar } = getGoogleCalendarClient();
      const timeMin = windowStart.toISOString();
      const timeMax = windowEnd.toISOString();
      const resp = await calendar.events.list({
        calendarId: process.env.GOOGLE_CALENDAR_ID || 'primary',
        timeMin,
        timeMax,
        singleEvents: true,
        orderBy: 'startTime',
        timeZone: 'America/Chicago',
      });
      const regex = /Room:\s*(.+?)\s*\((small|large)\)/i;
      calendarEvents = (resp.data.items || []).map((ev) => {
        const startIso = ev.start?.dateTime || ev.start?.date || '';
        const endIso = ev.end?.dateTime || ev.end?.date || '';
        const match = (ev.description || ev.summary || '').match(regex);
        const evType = (match?.[2] || '').toLowerCase();
        return { start: new Date(startIso), end: new Date(endIso), type: evType };
      }).filter((e) => e.type === roomType);
    } catch (_) {
      // If calendar creds missing, silently ignore
    }
    const busyTimeSlots = slots
      .map((slot) => {
        const countDb = overlapsArr.filter((r) => {
          const overlapsTime = new Date(r.start_time) < slot.end && new Date(r.end_time) > slot.start;
          if (!overlapsTime) return false;
          const rType = ((r as any).requested_room_type || (r as any).rooms?.type) as string | undefined;
          return rType === roomType;
        }).length;
        const countCal = calendarEvents.filter((e) => e.start < slot.end && e.end > slot.start).length;
        const count = countDb + countCal;
        return { 
          startTime: chicagoFmt.format(slot.start),
          endTime: chicagoFmt.format(slot.end),
          roomType,
          count,
        };
      })
      .filter((s) => s.count >= capacity)
      .map(({ startTime, endTime }) => ({ startTime, endTime, roomType }));

    // A room is available only if it has no direct conflict AND capacity is not exceeded for any slot in the window
    const directBusyRoomIds = new Set((overlapsAssigned || []).map((o) => o.room_id));
    const windowIsAtCapacity = busyTimeSlots.length > 0; // any slot full means capacity hit

    const availableRooms = (rooms || []).map((room) => ({
      id: room.id,
      name: room.name,
      type: room.type,
      capacity: room.capacity,
      available: !directBusyRoomIds.has(room.id) && !windowIsAtCapacity,
    }));

    return NextResponse.json({
      reservation: {
        id: reservation.id,
        start_time: reservation.start_time,
        end_time: reservation.end_time,
        roomType,
      },
      availableRooms,
      busyTimeSlots,
    });
  } catch (error: any) {
    console.error('Error fetching available rooms:', error);
    return NextResponse.json(
      { error: 'Failed to fetch available rooms', details: error.message },
      { status: 500 }
    );
  }
}
