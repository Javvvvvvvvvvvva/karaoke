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
    
    // 방 타입 및 방 번호 추출 함수 (summary(제목) 우선, description도 확인)
    const extractRoomInfo = (event: any): { type: 'small' | 'large' | null; roomNumber: number | null } => {
      const summary = event.summary || '';
      const description = event.description || '';
      
      // summary(제목)을 우선적으로 확인
      const summaryText = summary.toLowerCase();
      const descriptionText = description.toLowerCase();
      
      // Small room 패턴들 - 방 번호 추출
      // - "small 1", "small 2", "small 3", "small1", "small2", "small3"
      // - "s 1", "s 2", "s 3", "s1", "s2", "s3"
      // - "small room 1", "small room 2", "small room 3"
      const smallRoomNumberPattern = /(?:small\s*(?:room\s*)?|s\s*)([123])/i;
      
      // summary에서 먼저 확인
      let smallRoomMatch = summaryText.match(smallRoomNumberPattern);
      if (!smallRoomMatch) {
        // summary에 없으면 description에서 확인
        smallRoomMatch = descriptionText.match(smallRoomNumberPattern);
      }
      
      if (smallRoomMatch) {
        return { type: 'small', roomNumber: parseInt(smallRoomMatch[1], 10) };
      }
      
      // Small room (방 번호 없음) - 일반 "small" 패턴
      const smallPatterns = [
        /\bsmall\s*room\b/i,           // "small room", "small  room"
        /\bsmall\b/i,                   // "small" (단어 경계로 정확히 매칭)
      ];
      
      // summary에서 먼저 확인
      if (smallPatterns.some(pattern => pattern.test(summaryText))) {
        return { type: 'small', roomNumber: null };
      }
      // summary에 없으면 description에서 확인
      if (smallPatterns.some(pattern => pattern.test(descriptionText))) {
        return { type: 'small', roomNumber: null };
      }
      
      // Large room 패턴들
      const largePatterns = [
        /\blarge\s*room\b/i,            // "large room", "large  room"
        /\blarge\b/i,                   // "large" (단어 경계로 정확히 매칭)
        /\bL\b/,                        // "L" (대문자 L 단독)
      ];
      
      // summary에서 먼저 확인
      if (largePatterns.some(pattern => pattern.test(summaryText))) {
        return { type: 'large', roomNumber: null };
      }
      // summary에 없으면 description에서 확인
      if (largePatterns.some(pattern => pattern.test(descriptionText))) {
        return { type: 'large', roomNumber: null };
      }
      
      return { type: null, roomNumber: null };
    };
    
    // 기존 호환성을 위한 함수 (deprecated, but kept for backward compatibility)
    const extractRoomType = (event: any): 'small' | 'large' | null => {
      const { type } = extractRoomInfo(event);
      return type;
    };
    
    // 시간대별로 방 타입별 예약 개수 집계 (각 방별로 추적)
    const timeSlotBookings: Record<string, { 
      small: number; 
      large: number;
      small1: number;
      small2: number;
      small3: number;
    }> = {};
    
    events.forEach((event) => {
      if (!event.start || !event.end) return;
      
      // dateTime이 있으면 사용, 없으면 date 사용 (종일 이벤트)
      const startDateTime = event.start.dateTime || event.start.date;
      const endDateTime = event.end.dateTime || event.end.date;
      
      if (!startDateTime || !endDateTime) return;
      
      const start = new Date(startDateTime);
      const end = new Date(endDateTime);
      const roomInfo = extractRoomInfo(event);
      
      if (!roomInfo.type) {
        console.log(`  ⚠️ Event "${event.summary}" has no room type info`);
        console.log(`     Description: ${event.description}`);
        console.log(`     Summary: ${event.summary}`);
        // 방 타입을 추출할 수 없으면 스킵 (해당 예약 무시)
        return;
      }
      
      const startTime = formatToChicagoTime(start);
      const endTime = formatToChicagoTime(end);
      
      const roomLabel = roomInfo.roomNumber 
        ? `${roomInfo.type} ${roomInfo.roomNumber}` 
        : `${roomInfo.type} (no number)`;
      console.log(`  📌 Event: ${event.summary || 'No title'} (${roomLabel})`);
      console.log(`     Time: ${startTime} to ${endTime}`);
      
      // 시간 슬롯별로 예약 개수 집계 (Date 객체로 직접 처리하여 자정 넘어가는 경우도 처리)
      // 👉 모든 이벤트를 30분 단위 격자(00, 30분)에 맞춰 정렬해서,
      //    서로 다른 이벤트도 같은 타임슬롯 키를 사용하도록 수정
      let current = new Date(start);
      const endDate = new Date(end);
      
      // 초/밀리초 제거 후, 분을 0 또는 30으로 내림(floor) 처리
      current.setSeconds(0, 0);
      const initialMinutes = current.getMinutes();
      current.setMinutes(initialMinutes - (initialMinutes % 30));
      
      while (current < endDate) {
        // Chicago 시간대로 변환한 뒤, 항상 00 또는 30분 단위 슬롯으로 집계
        const timeKeyRaw = formatToChicagoTime(current); // e.g. "19:01", "19:17"
        const [rawH, rawM] = timeKeyRaw.split(':').map(Number);
        const flooredM = rawM < 30 ? 0 : 30;
        const timeKey = `${String(rawH).padStart(2, '0')}:${String(flooredM).padStart(2, '0')}`;
        
        if (!timeSlotBookings[timeKey]) {
          timeSlotBookings[timeKey] = { 
            small: 0, 
            large: 0,
            small1: 0,
            small2: 0,
            small3: 0,
          };
        }
        
        // 방 타입별 카운트
        timeSlotBookings[timeKey][roomInfo.type]++;
        
        // Small 방인 경우 방 번호별 카운트
        if (roomInfo.type === 'small' && roomInfo.roomNumber) {
          const roomKey = `small${roomInfo.roomNumber}` as 'small1' | 'small2' | 'small3';
          timeSlotBookings[timeKey][roomKey]++;
        }
        
        // 30분 단위로 증가 (이미 30분 격자에 맞춰져 있으므로 그대로 +30분)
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
      const roomInfo = extractRoomInfo(event);
      
      return {
        start: start.toISOString(),
        end: end.toISOString(),
        startTime,
        endTime,
        roomType: roomInfo.type, // room type 정보 추가
        roomNumber: roomInfo.roomNumber, // room number 정보 추가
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

