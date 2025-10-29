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
    
    // 예약된 시간대 추출
    const busySlots = events.map((event) => {
      if (!event.start || !event.end) return null;
      
      // dateTime이 있으면 사용, 없으면 date 사용 (종일 이벤트)
      const startDateTime = event.start.dateTime || event.start.date;
      const endDateTime = event.end.dateTime || event.end.date;
      
      if (!startDateTime || !endDateTime) return null;
      
      const start = new Date(startDateTime);
      const end = new Date(endDateTime);
      
      // 로컬 시간대로 변환하여 HH:mm 형식으로 추출
      const startHours = start.getHours();
      const startMinutes = start.getMinutes();
      const endHours = end.getHours();
      const endMinutes = end.getMinutes();
      
      const startTime = `${startHours.toString().padStart(2, '0')}:${startMinutes.toString().padStart(2, '0')}`;
      const endTime = `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`;
      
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

    const event = {
      summary,
      description,
      start: {
        dateTime: startDateTime,
        timeZone: 'America/Chicago', // 미네소타 시간대 (필요시 수정)
      },
      end: {
        dateTime: endDateTime,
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

