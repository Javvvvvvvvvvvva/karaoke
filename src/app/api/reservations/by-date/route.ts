import { chicagoDayBounds } from '@/lib/chicagoTime';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

// Helper: UTC 시간을 Chicago 시간으로 변환
const utcToChicago = (utcTime: string): { date: string; time: string } => {
  const date = new Date(utcTime);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  
  const parts = formatter.formatToParts(date);
  const year = parts.find(p => p.type === 'year')?.value || '';
  const month = parts.find(p => p.type === 'month')?.value || '';
  const day = parts.find(p => p.type === 'day')?.value || '';
  const hour = parts.find(p => p.type === 'hour')?.value || '';
  const minute = parts.find(p => p.type === 'minute')?.value || '';
  
  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}`,
  };
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date'); // YYYY-MM-DD 형식 (Chicago 시간 기준)
    const roomType = searchParams.get('roomType'); // 'small' or 'large'

    if (!date) {
      return NextResponse.json(
        { error: 'Date parameter is required (format: YYYY-MM-DD)' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    const { start: dayStartUtc, end: dayEndUtc } = chicagoDayBounds(date);

    // 예약 조회 (해당 날짜의 시작 시간이 포함된 모든 예약)
    let query = supabaseAdmin
      .from('reservations')
      .select('id, name, phone, email, start_time, end_time, status, requested_room_type, guests, notes, rooms(id, name, type)')
      .gte('start_time', dayStartUtc)
      .lt('start_time', dayEndUtc)
      .order('start_time', { ascending: true });

    // roomType 필터링
    if (roomType && (roomType === 'small' || roomType === 'large')) {
      query = query.eq('requested_room_type', roomType);
    }

    const { data: reservations, error } = await query;

    if (error) {
      throw error;
    }

    // Chicago 시간으로 변환하여 응답
    const formattedReservations = (reservations || []).map((res) => {
      const startChicago = utcToChicago(res.start_time);
      const endChicago = utcToChicago(res.end_time);
      
      return {
        id: res.id,
        name: res.name,
        phone: res.phone,
        email: res.email,
        date: startChicago.date,
        start_time_chicago: `${startChicago.date} ${startChicago.time}`,
        end_time_chicago: `${endChicago.date} ${endChicago.time}`,
        start_time_utc: res.start_time,
        end_time_utc: res.end_time,
        status: res.status,
        requested_room_type: res.requested_room_type,
        assigned_room: res.rooms ? (Array.isArray(res.rooms) ? res.rooms[0] : res.rooms) : null,
        guests: res.guests,
        notes: res.notes,
      };
    });

    return NextResponse.json({
      date,
      roomType: roomType || 'all',
      total: formattedReservations.length,
      reservations: formattedReservations,
    });
  } catch (error: unknown) {
    console.error('Error fetching reservations by date:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reservations', details: error instanceof Error ? error.message : undefined },
      { status: 500 }
    );
  }
}

