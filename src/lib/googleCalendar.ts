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
        dateTime: new Date(startDateTime).toISOString(),
        timeZone: 'America/Chicago', // 미네소타 시간대
      },
      end: {
        dateTime: new Date(endDateTime).toISOString(),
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

