import { NextRequest, NextResponse } from 'next/server';
import { createCalendarEvent } from '@/lib/googleCalendar';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      summary,
      description,
      startDateTime,
      endDateTime,
      attendeeEmail,
    } = body;

    if (!summary || !startDateTime || !endDateTime) {
      return NextResponse.json(
        { error: 'Missing required fields: summary, startDateTime, endDateTime' },
        { status: 400 }
      );
    }

    const event = await createCalendarEvent(
      summary,
      description || '',
      startDateTime,
      endDateTime,
      attendeeEmail
    );

    return NextResponse.json({
      success: true,
      event,
      eventId: event.id,
    });
  } catch (error: any) {
    console.error('Error creating calendar event:', error);
    
    // 환경 변수가 없는 경우 에러 메시지 반환
    if (error.message?.includes('Missing Google Calendar credentials')) {
      return NextResponse.json(
        { 
          error: 'Google Calendar is not configured',
          details: 'Please configure Google Calendar credentials in environment variables'
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to create calendar event', details: error.message },
      { status: 500 }
    );
  }
}

