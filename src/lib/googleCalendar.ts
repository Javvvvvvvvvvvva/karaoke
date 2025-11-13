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

// 특정 날짜의 예약된 시간 조회 (방 타입별)
export async function getBusyTimes(date: string, roomType?: 'small' | 'large') {
  try {
    const { calendar, calendarId } = getGoogleCalendarClient();
    
    // 날짜의 시작 시간과 종료 시간 설정
    // 자정을 넘어가는 예약(금/토 새벽 1시까지)도 포함하기 위해 다음날 오전 6시까지 검색
    // 시간대를 명시적으로 설정 (America/Chicago - CST/CDT)
    const dateStr = date; // YYYY-MM-DD 형식
    const startDate = new Date(`${dateStr}T00:00:00-06:00`); // CST (UTC-6)
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 1); // 다음날
    endDate.setHours(6, 0, 0, 0); // 다음날 오전 6시까지 (자정 넘어가는 예약 포함)

    const response = await calendar.events.list({
      calendarId,
      timeMin: startDate.toISOString(),
      timeMax: endDate.toISOString(),
      singleEvents: true,
      orderBy: 'startTime',
    });

    const events = response.data.items || [];
    console.log(`📅 Found ${events.length} events for date ${dateStr}`);
    console.log(`📅 Requested roomType: ${roomType || 'none (all events)'}`);
    
    if (events.length > 0) {
      console.log('📅 Events details:');
      events.forEach((event, idx) => {
        console.log(`  Event ${idx + 1}: "${event.summary}"`);
        console.log(`    Description: ${event.description || '(none)'}`);
      });
    }
    
    // 예약된 시간대 추출 (방 타입별로 그룹화)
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
    
    // 방 타입 추출 함수 (description 또는 summary에서)
    const extractRoomType = (event: any): 'small' | 'large' | null => {
      const description = event.description || '';
      const summary = event.summary || '';
      const text = `${description} ${summary}`.toLowerCase();
      
      // Small room 패턴들
      // - "small room", "small"
      // - "s 1", "s 2", "s 3", "s1", "s2", "s3" (공백 있거나 없거나)
      const smallPatterns = [
        /\bsmall\s*room\b/i,           // "small room", "small  room"
        /\bsmall\b/i,                   // "small" (단어 경계로 정확히 매칭)
        /\bs\s*1\b/i,                   // "s 1", "s1"
        /\bs\s*2\b/i,                   // "s 2", "s2"
        /\bs\s*3\b/i,                   // "s 3", "s3"
      ];
      
      // Large room 패턴들
      // - "large room", "large"
      // - "L", "l" (단독)
      const largePatterns = [
        /\blarge\s*room\b/i,            // "large room", "large  room"
        /\blarge\b/i,                   // "large" (단어 경계로 정확히 매칭)
        /\bL\b/,                        // "L" (대문자 L 단독)
      ];
      
      // Small room 체크
      if (smallPatterns.some(pattern => pattern.test(text))) {
        return 'small';
      }
      
      // Large room 체크
      if (largePatterns.some(pattern => pattern.test(text))) {
        return 'large';
      }
      
      return null;
    };
    
    // 시간대별로 방 타입별 예약 개수 집계
    const timeSlotBookings: Record<string, { small: number; large: number }> = {};
    
    events.forEach((event) => {
      if (!event.start || !event.end) return;
      
      // dateTime이 있으면 사용, 없으면 date 사용 (종일 이벤트)
      const startDateTime = event.start.dateTime || event.start.date;
      const endDateTime = event.end.dateTime || event.end.date;
      
      if (!startDateTime || !endDateTime) return;
      
      const start = new Date(startDateTime);
      const end = new Date(endDateTime);
      const roomTypeFromEvent = extractRoomType(event);
      
      if (!roomTypeFromEvent) {
        console.log(`  ⚠️ Event "${event.summary}" has no room type info`);
        console.log(`     Description: ${event.description}`);
        console.log(`     Summary: ${event.summary}`);
        // 방 타입을 추출할 수 없으면 스킵 (해당 예약 무시)
        return;
      }
      
      const startTime = formatToChicagoTime(start);
      const endTime = formatToChicagoTime(end);
      
      console.log(`  📌 Event: ${event.summary || 'No title'} (${roomTypeFromEvent} room)`);
      console.log(`     Time: ${startTime} to ${endTime}`);
      
      // 시간 슬롯별로 예약 개수 집계 (Date 객체로 직접 처리하여 자정 넘어가는 경우도 처리)
      let current = new Date(start);
      const endDate = new Date(end);
      
      while (current < endDate) {
        // Chicago 시간대로 변환
        const timeKey = formatToChicagoTime(current);
        
        if (!timeSlotBookings[timeKey]) {
          timeSlotBookings[timeKey] = { small: 0, large: 0 };
        }
        
        timeSlotBookings[timeKey][roomTypeFromEvent]++;
        
        // 30분 단위로 증가
        current = new Date(current.getTime() + 30 * 60 * 1000);
      }
    });
    
    // roomType이 지정된 경우, 해당 방 타입이 가득 찬 시간대만 반환
    if (roomType) {
      const maxCapacity = roomType === 'small' ? 3 : 1;
      const busySlots: Array<{ startTime: string; endTime: string }> = [];
      
      console.log(`📊 Checking room type ${roomType}, max capacity: ${maxCapacity}`);
      console.log(`📊 Total time slots with bookings: ${Object.keys(timeSlotBookings).length}`);
      
      // 연속된 시간대 그룹화 (시간 순서대로 정렬: 영업시간 → 새벽)
      const allTimeSlots = Object.keys(timeSlotBookings);
      const beforeMidnight = allTimeSlots.filter(t => {
        const [h] = t.split(':').map(Number);
        return h >= 6; // 06:00 이후 (일반 영업시간)
      }).sort();
      const afterMidnight = allTimeSlots.filter(t => {
        const [h] = t.split(':').map(Number);
        return h < 6; // 00:00~05:59 (다음날 새벽)
      }).sort();
      
      // 올바른 시간 순서: 영업시간 먼저, 그 다음 새벽
      const timeSlots = [...beforeMidnight, ...afterMidnight];
      let currentRangeStart: string | null = null;
      let currentRangeEnd: string | null = null;
      
      for (let i = 0; i < timeSlots.length; i++) {
        const timeSlot = timeSlots[i];
        const bookings = timeSlotBookings[timeSlot];
        const count = bookings[roomType] || 0;
        
        console.log(`  ⏰ Time slot ${timeSlot}: ${count} ${roomType} room(s) booked (max: ${maxCapacity})`);
        
        // 이전 슬롯과 연속되는지 확인 (30분 차이인지)
        const isConsecutive = (() => {
          if (!currentRangeEnd) return true;
          
          const [prevH, prevM] = currentRangeEnd.split(':').map(Number);
          const [currH, currM] = timeSlot.split(':').map(Number);
          
          const prevMinutes = prevH * 60 + prevM;
          const currMinutes = currH * 60 + currM;
          
          // 30분 차이여야 연속
          return (currMinutes - prevMinutes) === 30;
        })();
        
        // 가득 찬 경우만 busy로 표시 (예: 스몰방 3개, 라지방 1개)
        if (count >= maxCapacity) {
          // 연속되지 않으면 이전 범위 종료하고 새로 시작
          if (!isConsecutive && currentRangeStart && currentRangeEnd) {
            const [h, m] = currentRangeEnd.split(':').map(Number);
            let eh = h;
            let em = m + 30;
            if (em >= 60) { em = 0; eh += 1; }
            const actualEndTime = `${String(eh).padStart(2,'0')}:${String(em).padStart(2,'0')}`;
            
            busySlots.push({
              startTime: currentRangeStart,
              endTime: actualEndTime,
            });
            console.log(`    ✅ Added busy range: ${currentRangeStart} - ${actualEndTime}`);
            currentRangeStart = null;
            currentRangeEnd = null;
          }
          
          if (!currentRangeStart) {
            currentRangeStart = timeSlot;
          }
          currentRangeEnd = timeSlot;
        } else {
          // 가득 차지 않은 경우 범위 종료 (endTime은 슬롯의 끝 시간 = 슬롯 + 30분)
          if (currentRangeStart && currentRangeEnd) {
            const [h, m] = currentRangeEnd.split(':').map(Number);
            let eh = h;
            let em = m + 30;
            if (em >= 60) { em = 0; eh += 1; }
            const actualEndTime = `${String(eh).padStart(2,'0')}:${String(em).padStart(2,'0')}`;
            
            busySlots.push({
              startTime: currentRangeStart,
              endTime: actualEndTime,
            });
            console.log(`    ✅ Added busy range: ${currentRangeStart} - ${actualEndTime}`);
          }
          currentRangeStart = null;
          currentRangeEnd = null;
        }
      }
      
      // 마지막 범위 추가 (endTime은 슬롯의 끝 시간 = 슬롯 + 30분)
      if (currentRangeStart && currentRangeEnd) {
        // currentRangeEnd는 마지막 busy 슬롯 (예: 13:30)
        // 실제 종료 시간은 13:30 + 30분 = 14:00
        const [h, m] = currentRangeEnd.split(':').map(Number);
        let eh = h;
        let em = m + 30;
        if (em >= 60) { em = 0; eh += 1; }
        const actualEndTime = `${String(eh).padStart(2,'0')}:${String(em).padStart(2,'0')}`;
        
        busySlots.push({
          startTime: currentRangeStart,
          endTime: actualEndTime,
        });
        console.log(`    ✅ Added final busy range: ${currentRangeStart} - ${actualEndTime}`);
      }
      
      console.log(`📊 Room type ${roomType}: ${busySlots.length} busy time ranges (when all rooms are full)`);
      return busySlots;
    }
    
    // roomType이 지정되지 않은 경우, 모든 예약 반환 (room type 정보 포함)
    const busySlots = events.map((event) => {
      if (!event.start || !event.end) return null;
      
      const startDateTime = event.start.dateTime || event.start.date;
      const endDateTime = event.end.dateTime || event.end.date;
      
      if (!startDateTime || !endDateTime) return null;
      
      const start = new Date(startDateTime);
      const end = new Date(endDateTime);
      const startTime = formatToChicagoTime(start);
      const endTime = formatToChicagoTime(end);
      const roomTypeFromEvent = extractRoomType(event);
      
      return {
        start: start.toISOString(),
        end: end.toISOString(),
        startTime,
        endTime,
        roomType: roomTypeFromEvent, // room type 정보 추가
        summary: event.summary,
        description: event.description,
      };
    }).filter(Boolean);

    return busySlots;
  } catch (error) {
    console.error('Error fetching busy times from Google Calendar:', error);
    // 에러가 나도 빈 배열 반환 (시스템이 계속 작동하도록)
    return [];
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
    const formatForGoogleCalendar = (input: string): string => {
      // 입력이 "YYYY-MM-DDTHH:mm:ss" 형태(오프셋 없음)이면 America/Chicago 로컬 시간으로 그대로 사용
      const naivePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/;
      if (naivePattern.test(input)) {
        return input; // timeZone 필드가 'America/Chicago'이므로 그대로 올려도 로컬로 해석됨
      }

      // 그 외(Z 포함 등)는 America/Chicago로 변환한 뒤 반환
      const date = new Date(input);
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
      const parts = formatter.formatToParts(date);
      const year = parts.find(p => p.type === 'year')?.value;
      const month = parts.find(p => p.type === 'month')?.value;
      const day = parts.find(p => p.type === 'day')?.value;
      const hour = parts.find(p => p.type === 'hour')?.value;
      const minute = parts.find(p => p.type === 'minute')?.value;
      const second = parts.find(p => p.type === 'second')?.value || '00';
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

