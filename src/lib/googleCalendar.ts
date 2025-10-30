import { google } from 'googleapis';

// Google Calendar 클라이언트 생성
export function getGoogleCalendarClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Missing Google Calendar credentials');
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    'urn:ietf:wg:oauth:2.0:oob' // Redirect URI (service account 방식이 아니므로 필요)
  );

  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  return { calendar, calendarId };
}

// 특정 날짜의 예약된 시간 조회
export async function getBusyTimes(date: string) {
  try {
    const { calendar, calendarId } = getGoogleCalendarClient();
    
    // 날짜의 시작 시간과 종료 시간 설정 (00:00 ~ 23:59)
    // 시간대를 명시적으로 설정 (America/Chicago - CST/CDT)
    const dateStr = date; // YYYY-MM-DD 형식
    const startDate = new Date(`${dateStr}T00:00:00-06:00`); // CST (UTC-6)
    const endDate = new Date(`${dateStr}T23:59:59-06:00`); // CST (UTC-6)

    const response = await calendar.events.list({
      calendarId,
      timeMin: startDate.toISOString(),
      timeMax: endDate.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];
    console.log(`📅 Found ${events.length} events for date ${dateStr}`);
    
    // 예약된 시간대 추출
    const busySlots = events.map((event) => {
      if (!event.start || !event.end) return null;
      
      // dateTime이 있으면 사용, 없으면 date 사용 (종일 이벤트)
      const startDateTime = event.start.dateTime || event.start.date;
      const endDateTime = event.end.dateTime || event.end.date;
      
      if (!startDateTime || !endDateTime) return null;
      
      const start = new Date(startDateTime);
      const end = new Date(endDateTime);
      
      // America/Chicago 시간대로 변환하여 HH:mm 형식으로 추출
      // 구글 캘린더 이벤트는 America/Chicago 시간대로 저장되므로 같은 시간대로 변환해야 함
      const formatToChicagoTime = (date: Date): string => {
        const formatter = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Chicago',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        });
        
        const parts = formatter.formatToParts(date);
        const hour = parts.find(p => p.type === 'hour')?.value || '00';
        const minute = parts.find(p => p.type === 'minute')?.value || '00';
        
        return `${hour}:${minute}`;
      };
      
      const startTime = formatToChicagoTime(start);
      const endTime = formatToChicagoTime(end);
      
      console.log(`  📌 Event: ${event.summary || 'No title'}`);
      console.log(`     Original: ${startDateTime} to ${endDateTime}`);
      console.log(`     Chicago time: ${startTime} to ${endTime}`);
      
      return {
        start: start.toISOString(),
        end: end.toISOString(),
        startTime,
        endTime,
      };
    }).filter(Boolean);

    return busySlots;
  } catch (error) {
    console.error('Error fetching busy times from Google Calendar:', error);
    throw error;
  }
}

// 구글 캘린더에 이벤트 생성
export async function createCalendarEvent(
  summary: string,
  description: string,
  startDateTime: string,
  endDateTime: string,
  attendeeEmail?: string
) {
  try {
    const { calendar, calendarId } = getGoogleCalendarClient();

    // ISO 문자열을 America/Chicago 시간대의 로컬 시간으로 변환
    // Supabase의 TIMESTAMP WITH TIME ZONE은 UTC로 저장되므로,
    // 이를 America/Chicago 시간대로 변환해야 함
    const formatForGoogleCalendar = (isoString: string): string => {
      const date = new Date(isoString);
      
      // America/Chicago 시간대로 포맷팅
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      
      // 날짜와 시간을 별도로 포맷팅하고 조합
      const parts = formatter.formatToParts(date);
      const year = parts.find(p => p.type === 'year')?.value;
      const month = parts.find(p => p.type === 'month')?.value;
      const day = parts.find(p => p.type === 'day')?.value;
      const hour = parts.find(p => p.type === 'hour')?.value;
      const minute = parts.find(p => p.type === 'minute')?.value;
      const second = parts.find(p => p.type === 'second')?.value || '00';
      
      // ISO 8601 형식 (시간대 정보 없이) - Google Calendar가 timeZone과 함께 해석함
      return `${year}-${month}-${day}T${hour}:${minute}:${second}`;
    };

    const event = {
      summary,
      description,
      start: {
        dateTime: formatForGoogleCalendar(startDateTime),
        timeZone: 'America/Chicago', // 미네소타 시간대
      },
      end: {
        dateTime: formatForGoogleCalendar(endDateTime),
        timeZone: 'America/Chicago',
      },
      ...(attendeeEmail && {
        attendees: [{ email: attendeeEmail }],
      }),
    };

    const response = await calendar.events.insert({
      calendarId,
      requestBody: event,
    });

    return response.data;
  } catch (error) {
    console.error('Error creating calendar event:', error);
    throw error;
  }
}

