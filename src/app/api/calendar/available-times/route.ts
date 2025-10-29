import { NextRequest, NextResponse } from 'next/server';
import { getBusyTimes } from '@/lib/googleCalendar';
import { format, parseISO } from 'date-fns';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const date = searchParams.get('date');

    if (!date) {
      return NextResponse.json(
        { error: 'Date parameter is required' },
        { status: 400 }
      );
    }

    // 구글 캘린더에서 예약된 시간 조회
    const busySlots = await getBusyTimes(date);

    return NextResponse.json({
      date,
      busySlots,
    });
  } catch (error: any) {
    console.error('Error fetching available times:', error);
    
    // 환경 변수가 없는 경우 빈 배열 반환 (개발 중에는 문제 없도록)
    if (error.message?.includes('Missing Google Calendar credentials')) {
      return NextResponse.json({
        date: request.nextUrl.searchParams.get('date'),
        busySlots: [],
      });
    }

    return NextResponse.json(
      { error: 'Failed to fetch available times' },
      { status: 500 }
    );
  }
}

