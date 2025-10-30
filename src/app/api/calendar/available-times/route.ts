import { NextRequest, NextResponse } from 'next/server';
import { getBusyTimes } from '@/lib/googleCalendar';
import { format, parseISO } from 'date-fns';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get('date');
    const roomType = searchParams.get('roomType') as 'small' | 'large' | null;

    console.log(`📅 API: Fetching available times for date: ${date}, roomType: ${roomType}`);

    if (!date) {
      console.error('❌ API: Date parameter is missing');
      return NextResponse.json(
        { error: 'Date parameter is required' },
        { status: 400 }
      );
    }

    // 구글 캘린더에서 예약된 시간 조회 (방 타입별)
    console.log(`📅 API: Calling getBusyTimes for ${date}`);
    console.log(`📅 API: roomType parameter: "${roomType}" (type: ${typeof roomType})`);
    console.log(`📅 API: roomType after processing: ${roomType || undefined} (${roomType ? 'will filter by room type' : 'will return all events'})`);
    const busySlots = await getBusyTimes(date, roomType || undefined);
    console.log(`📅 API: Got ${busySlots?.length || 0} busy slots`);
    if (busySlots && busySlots.length > 0) {
      console.log(`📅 API: Busy slots:`, JSON.stringify(busySlots, null, 2));
    }

    return NextResponse.json({
      date,
      roomType: roomType || null, // 디버깅용: roomType이 제대로 전달되었는지 확인
      busySlots: busySlots || [],
      debug: {
        roomTypeReceived: roomType,
        roomTypeProcessed: roomType || undefined,
        busySlotsCount: busySlots?.length || 0,
      },
    });
  } catch (error: any) {
    console.error('❌ API Error fetching available times:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error stack:', error.stack);
    
    // 환경 변수가 없는 경우 빈 배열 반환 (개발 중에는 문제 없도록)
    if (error.message?.includes('Missing Google Calendar credentials')) {
      console.warn('⚠️ Google Calendar credentials not configured');
      return NextResponse.json({
        date: request.nextUrl.searchParams.get('date'),
        busySlots: [],
        warning: 'Google Calendar credentials not configured',
      });
    }

    return NextResponse.json(
      { 
        error: 'Failed to fetch available times',
        details: error.message,
      },
      { status: 500 }
    );
  }
}

