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

    const reservationRoomType = (reservation.rooms as any)?.type;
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
      busySlots = busyTimes.map(slot => {
        // slot이 { startTime, endTime } 형식인지 확인
        if ('startTime' in slot && 'endTime' in slot) {
          return {
            startTime: slot.startTime,
            endTime: slot.endTime,
            roomType: reservationRoomType,
          };
        }
        return null;
      }).filter((slot): slot is { startTime: string; endTime: string; roomType: string } => slot !== null);
    } catch (error) {
      console.warn('Could not fetch busy times from Google Calendar:', error);
      // 구글 캘린더 조회 실패해도 계속 진행
    }

    // 각 방의 사용 가능 여부 확인
    // (현재는 간단하게 모든 방을 사용 가능으로 표시)
    // 향후 개선: 구글 캘린더 이벤트에서 특정 방 이름으로 예약이 있는지 확인
    const availableRooms = allRooms.map((room) => {
      return {
        id: room.id,
        name: room.name,
        type: room.type,
        capacity: room.capacity,
        // 추후 개선: 특정 방의 예약 여부 확인
        available: true,
      };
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

