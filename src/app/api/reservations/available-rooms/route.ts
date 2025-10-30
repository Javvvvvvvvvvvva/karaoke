import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getBusyTimes } from '@/lib/googleCalendar';

/**
 * 예약 승인 시 사용 가능한 방 목록 조회
 * GET /api/reservations/available-rooms?reservationId=xxx
 * 
 * 반환: 해당 예약 시간대에 예약 가능한 방 목록 (방 타입별)
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const reservationId = searchParams.get('reservationId');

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

    const reservationRoomType = (reservation.requested_room_type as 'small'|'large') || (reservation.rooms as any)?.type;
    if (!reservationRoomType) {
      return NextResponse.json(
        { error: 'Reservation room type not found' },
        { status: 400 }
      );
    }

    // 해당 방 타입의 모든 방 조회
    const { data: allRooms, error: roomsError } = await supabaseAdmin
      .from('rooms')
      .select('*')
      .eq('type', reservationRoomType)
      .order('name');

    if (roomsError) {
      return NextResponse.json(
        { error: 'Failed to fetch rooms' },
        { status: 500 }
      );
    }

    // 예약 시간 추출 (YYYY-MM-DD 형식)
    const startTime = new Date(reservation.start_time);
    const endTime = new Date(reservation.end_time);
    const dateStr = startTime.toISOString().split('T')[0];

    // 구글 캘린더에서 해당 날짜/시간대에 예약된 방 조회
    let busySlots: Array<{ startTime: string; endTime: string; roomType: string }> = [];
    try {
      const busyTimes = await getBusyTimes(dateStr, reservationRoomType);
      // busyTimes는 시간대별로 그룹화되어 있으므로, 각 슬롯의 특정 방 정보는 알 수 없음
      // 대신 해당 시간대에 예약이 있는지만 확인
      busySlots = busyTimes
        .filter((slot): slot is { startTime: string; endTime: string } => 
          slot !== null && 
          typeof slot === 'object' && 
          'startTime' in slot && 
          'endTime' in slot
        )
        .map(slot => ({
          startTime: slot.startTime,
          endTime: slot.endTime,
          roomType: reservationRoomType,
        }));
    } catch (error) {
      console.warn('Could not fetch busy times from Google Calendar:', error);
      // 구글 캘린더 조회 실패해도 계속 진행
    }

    // DB의 다른 겹치는 예약을 조회(현재 예약 제외)
    const supabaseOverlaps = await supabaseAdmin
      .from('reservations')
      .select('id, room_id, status, start_time, end_time, requested_room_type')
      .neq('id', reservation.id)
      .in('status', ['pending', 'approved'])
      .or([
        `requested_room_type.eq.${reservationRoomType}`,
        `room_id.in.(${(allRooms || []).map(r => r.id).join(',')})`,
      ].join(','));

    const others = supabaseOverlaps.data || [];

    // 30분 슬롯 기준 겹침 여부 함수 (America/Chicago 기준 시각 비교)
    const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) => {
      const toParts = (iso: string) => {
        const dt = new Date(iso);
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', hour12: false,
        }).formatToParts(dt);
        const hh = parseInt(parts.find(p => p.type==='hour')?.value || '0', 10);
        const mm = parseInt(parts.find(p => p.type==='minute')?.value || '0', 10);
        return hh*60 + mm;
      };
      const sA = toParts(aStart); const eA = toParts(aEnd);
      const sB = toParts(bStart); const eB = toParts(bEnd);
      return sA < eB && sB < eA; // [s,e) 겹침
    };

    // 같은 타입의 승인된 예약 중, 특정 방에 배정된 건은 그 방을 사용 불가 처리
    const approvedAssigned = new Set<string>();
    others.forEach((r: any) => {
      if (r.status === 'approved' && r.room_id) {
        if (overlaps(reservation.start_time, reservation.end_time, r.start_time, r.end_time)) {
          approvedAssigned.add(r.room_id);
        }
      }
    });

    // 타입 총량 기준: (다른 예약) 동시간대 개수 >= 용량이면 전체 사용 불가
    const capacity = reservationRoomType === 'small' ? 3 : 1;
    const concurrentCount = others.filter((r: any) => overlaps(reservation.start_time, reservation.end_time, r.start_time, r.end_time)).length;
    const allBlockedByCapacity = concurrentCount >= capacity;

    const availableRooms = (allRooms || []).map((room) => {
      const blockedByAssignment = approvedAssigned.has(room.id);
      const available = !blockedByAssignment && !allBlockedByCapacity;
      return { id: room.id, name: room.name, type: room.type, capacity: room.capacity, available };
    });

    return NextResponse.json({
      reservation: {
        id: reservation.id,
        start_time: reservation.start_time,
        end_time: reservation.end_time,
        roomType: reservationRoomType,
      },
      availableRooms,
      busyTimeSlots: busySlots,
    });
  } catch (error: any) {
    console.error('Error fetching available rooms:', error);
    return NextResponse.json(
      { error: 'Failed to fetch available rooms', details: error.message },
      { status: 500 }
    );
  }
}

