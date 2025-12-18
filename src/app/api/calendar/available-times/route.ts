import { NextRequest, NextResponse } from 'next/server';
import { getBusyTimes } from '@/lib/googleCalendar';
import { getSupabaseAdmin } from '@/lib/supabase';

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
    // 구글 캘린더에서 원시 이벤트 데이터 가져오기 (capacity 체크하지 않음)
    // roomType을 전달하지 않아서 모든 이벤트를 가져옴
    const busySlots = await getBusyTimes(date, undefined);
    console.log(`📅 API: Got ${busySlots?.length || 0} calendar events`);

    // ===============================
    // DB 예약(대기+승인)과 구글 캘린더를 함께 집계
    // ===============================
    let mergedBusySlots: Array<{ startTime: string; endTime: string }> = [];
    let roomOccupancy: Record<string, Record<string, boolean>> = {};

    if (roomType) {
      const maxCapacity = roomType === 'small' ? 3 : 1;
      const supabase = getSupabaseAdmin();

      // 선택한 방 타입의 모든 방 조회 (방 번호 포함)
      const { data: rooms } = await supabase
        .from('rooms')
        .select('id, name, type')
        .eq('type', roomType)
        .order('name', { ascending: true });

      // Small 방인 경우 방 번호 매핑 (name에서 번호 추출: "Small 1", "Small 2", "Small 3")
      const roomNumberMap: Record<string, number> = {};
      if (roomType === 'small' && rooms) {
        rooms.forEach((room: any) => {
          const match = room.name?.match(/(\d+)/);
          if (match) {
            roomNumberMap[room.id] = parseInt(match[1], 10);
          }
        });
      }

      if (rooms && rooms.length > 0) {
        // 해당 날짜의 pending/approved 예약 조회
        const dayStart = `${date}T00:00:00-06:00`;
        const nextDayEnd = new Date(new Date(date).getTime() + 48 * 60 * 60 * 1000).toISOString();
        
        // DB에서는 pending + approved 모두 조회
        const { data: allReservations, error: resError } = await supabase
          .from('reservations')
          .select('start_time, end_time, room_id, status, requested_room_type, rooms(id, name, type)')
          .in('status', ['pending', 'approved'])
          .gte('start_time', dayStart)
          .lt('start_time', nextDayEnd);
        
        if (resError) {
          console.error('Error fetching reservations:', resError);
        }
        
        // JavaScript에서 필터링: requested_room_type이 일치하거나, 배정된 room의 type이 일치
        const reservations = (allReservations || []).filter((r: any) => {
          const reqType = r.requested_room_type;
          const assignedType = r.rooms?.type;
          return reqType === roomType || assignedType === roomType;
        });
        
        console.log(`📊 Found ${reservations.length} DB reservations for ${roomType} room on ${date}`);

        // 30분 단위로 집계 (America/Chicago 기준) - 각 방별로 추적
        const toChicagoTimeParts = (iso: string): { hh: number; mm: number } => {
          const dt = new Date(iso);
          const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Chicago',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).formatToParts(dt);
          const hh = parseInt(parts.find(p => p.type === 'hour')?.value || '0', 10);
          const mm = parseInt(parts.find(p => p.type === 'minute')?.value || '0', 10);
          return { hh, mm };
        };

        // 각 시간대별로 각 방의 사용 여부 추적
        // Small 방: { '20:00': { small1: true, small2: false, small3: true }, ... }
        // Large 방: { '20:00': { large: true }, ... }
        // roomOccupancy는 이미 위에서 초기화됨

        // DB 예약 집계 - 각 방별로 추적
        (reservations || []).forEach((res) => {
          const { hh: shInit, mm: smInit } = toChicagoTimeParts(res.start_time);
          const { hh: eh, mm: em } = toChicagoTimeParts(res.end_time);
          let sh = shInit;
          let sm = smInit - (smInit % 30);
          
          let endTotalMinutes = eh * 60 + em;
          const crossesMidnight = eh < sh || (eh === sh && em < smInit);
          if (crossesMidnight) {
            endTotalMinutes += 24 * 60;
          }

          // 방 식별자 결정
          let roomIdentifier: string;
          if (res.room_id && roomNumberMap[res.room_id]) {
            // Approved 예약: room_id로 방 번호 확인
            roomIdentifier = `small${roomNumberMap[res.room_id]}`;
          } else if (roomType === 'small') {
            // Pending 예약: 방 번호를 알 수 없으므로 모든 small 방에 표시하지 않음
            // (실제로는 어떤 방이든 될 수 있지만, 보수적으로 처리)
            roomIdentifier = 'small_unknown';
          } else {
            roomIdentifier = 'large';
          }

          let currentMinutes = sh * 60 + sm;
          while (currentMinutes < endTotalMinutes) {
            const displayHour = currentMinutes >= 24 * 60 
              ? Math.floor((currentMinutes % (24 * 60)) / 60)
              : Math.floor(currentMinutes / 60);
            const displayMin = currentMinutes % 60;
            
            const key = `${String(displayHour).padStart(2, '0')}:${String(displayMin).padStart(2, '0')}`;
            
            if (!roomOccupancy[key]) {
              roomOccupancy[key] = {};
            }
            
            // 해당 방이 해당 시간대에 사용 중임을 표시
            if (roomIdentifier !== 'small_unknown') {
              roomOccupancy[key][roomIdentifier] = true;
            } else {
              // Unknown인 경우, 모든 small 방에 표시하지 않고 나중에 처리
              // (Google Calendar에서 방 번호를 확인할 수 있을 수 있음)
            }

            currentMinutes += 30;
          }
        });
        
        // 구글 캘린더 이벤트도 집계 - 방 번호 포함
        const calendarEvents = (busySlots || []).filter((event: any) => {
          return event.roomType === roomType;
        });
        
        console.log(`📊 Found ${calendarEvents.length} calendar events for ${roomType} room`);
        
        calendarEvents.forEach((event: any) => {
          if (!event.start || !event.end) return;
          
          const { hh: shInit, mm: smInit } = toChicagoTimeParts(event.start);
          const { hh: eh, mm: em } = toChicagoTimeParts(event.end);
          let sh = shInit;
          let sm = smInit - (smInit % 30);
          
          let endTotalMinutes = eh * 60 + em;
          const crossesMidnight = eh < sh || (eh === sh && em < smInit);
          if (crossesMidnight) {
            endTotalMinutes += 24 * 60;
          }

          // 방 식별자 결정 (Google Calendar에서 방 번호 추출)
          let roomIdentifier: string;
          if (roomType === 'small' && event.roomNumber) {
            roomIdentifier = `small${event.roomNumber}`;
          } else if (roomType === 'small') {
            // 방 번호를 알 수 없는 경우
            roomIdentifier = 'small_unknown';
          } else {
            roomIdentifier = 'large';
          }

          let currentMinutes = sh * 60 + sm;
          while (currentMinutes < endTotalMinutes) {
            const displayHour = currentMinutes >= 24 * 60 
              ? Math.floor((currentMinutes % (24 * 60)) / 60)
              : Math.floor(currentMinutes / 60);
            const displayMin = currentMinutes % 60;
            
            const key = `${String(displayHour).padStart(2, '0')}:${String(displayMin).padStart(2, '0')}`;
            
            if (!roomOccupancy[key]) {
              roomOccupancy[key] = {};
            }
            
            if (roomIdentifier !== 'small_unknown') {
              roomOccupancy[key][roomIdentifier] = true;
            }

            currentMinutes += 30;
          }
        });

        // 각 시간대별로 모든 방이 사용 중인지 확인
        // Small 방의 경우: 3개 방 모두 사용 중인 시간대만 busy로 표시
        // Large 방의 경우: 1개 방 사용 중인 시간대를 busy로 표시
        const counts: Record<string, number> = {};
        Object.keys(roomOccupancy).forEach((timeKey) => {
          const occupied = roomOccupancy[timeKey];
          if (roomType === 'small') {
            // Small 방: 3개 방 모두 사용 중인지 확인
            const occupiedCount = (occupied.small1 ? 1 : 0) + 
                                 (occupied.small2 ? 1 : 0) + 
                                 (occupied.small3 ? 1 : 0);
            counts[timeKey] = occupiedCount;
          } else {
            // Large 방: 1개 방 사용 중인지 확인
            counts[timeKey] = occupied.large ? 1 : 0;
          }
        });

        console.log(`📊 Combined room occupancy for ${roomType} room:`, roomOccupancy);
        console.log(`📊 Combined counts for ${roomType} room:`, counts);

        // counts가 용량을 초과/충족하는 구간을 busy로 변환
        // Small 방: 3개 모두 사용 중인 시간대만 busy
        // Large 방: 1개 사용 중인 시간대를 busy
        // 자정 이후 슬롯(00:00~05:59)과 일반 슬롯(06:00~23:59)을 분리
        const timeKeys = Object.keys(counts);
        const beforeMidnight = timeKeys.filter(t => {
          const [h] = t.split(':').map(Number);
          return h >= 6; // 06:00 이후만 (일반 영업시간)
        }).sort();
        const afterMidnight = timeKeys.filter(t => {
          const [h] = t.split(':').map(Number);
          return h < 6; // 00:00~05:59 (다음날 새벽)
        }).sort();
        
        // 정상 순서로 처리: 영업시간(06:00~23:59) → 새벽(00:00~05:59)
        const sortedTimeKeys = [...beforeMidnight, ...afterMidnight];
        
        let rangeStart: string | null = null;
        let rangeEnd: string | null = null;
        
        sortedTimeKeys.forEach((t) => {
          const c = counts[t] || 0;
          console.log(`  📊 Slot ${t}: ${c}/${maxCapacity}`);
          
          // 이전 슬롯과 연속되는지 확인 (30분 차이인지)
          const isConsecutive = (() => {
            if (!rangeEnd) return true;
            
            const [prevH, prevM] = rangeEnd.split(':').map(Number);
            const [currH, currM] = t.split(':').map(Number);
            
            const prevMinutes = prevH * 60 + prevM;
            const currMinutes = currH * 60 + currM;
            
            // 30분 차이여야 연속
            return (currMinutes - prevMinutes) === 30;
          })();
          
          if (c >= maxCapacity) {
            // 연속되지 않으면 이전 범위 종료하고 새로 시작
            if (!isConsecutive && rangeStart && rangeEnd) {
              const [h, m] = rangeEnd.split(':').map(Number);
              let eh = h; let em = m + 30;
              if (em >= 60) { em = 0; eh += 1; }
              const endTime = `${String(eh).padStart(2,'0')}:${String(em).padStart(2,'0')}`;
              mergedBusySlots.push({ startTime: rangeStart, endTime });
              console.log(`    ✅ Added busy range: ${rangeStart} - ${endTime}`);
              rangeStart = null; rangeEnd = null;
            }
            
            if (!rangeStart) rangeStart = t;
            rangeEnd = t;
          } else {
            if (rangeStart && rangeEnd) {
              // endTime은 마지막 슬롯 + 30분
              const [h, m] = (rangeEnd as string).split(':').map(Number);
              let eh = h; let em = m + 30;
              if (em >= 60) { em = 0; eh += 1; }
              const endTime = `${String(eh).padStart(2,'0')}:${String(em).padStart(2,'0')}`;
              mergedBusySlots.push({ startTime: rangeStart, endTime });
              console.log(`    ✅ Added busy range: ${rangeStart} - ${endTime}`);
            }
            rangeStart = null; rangeEnd = null;
          }
        });
        
        if (rangeStart && rangeEnd) {
          const [h, m] = (rangeEnd as string).split(':').map(Number);
          let eh = h; let em = m + 30;
          if (em >= 60) { em = 0; eh += 1; }
          const endTime = `${String(eh).padStart(2,'0')}:${String(em).padStart(2,'0')}`;
          mergedBusySlots.push({ startTime: rangeStart, endTime });
          console.log(`    ✅ Added final busy range: ${rangeStart} - ${endTime}`);
        }
      }
    }

    // Small 방인 경우 각 방의 개별 사용 가능 시간 정보도 계산
    let roomAvailability: Record<string, Array<{ startTime: string; endTime: string }>> | null = null;
    
    if (roomType === 'small') {
          // 각 방(small 1, 2, 3)의 사용 가능한 연속 시간대 계산
          roomAvailability = {
            small1: [],
            small2: [],
            small3: [],
          };

          // 모든 가능한 시간대 생성 (토요일: 11:00 - 23:30, 30분 간격)
          // 요일 확인을 위해 날짜 파싱
          const selectedDate = new Date(date + 'T00:00:00-06:00');
          const dayOfWeek = selectedDate.getDay();
          
          // 요일별 영업 시간 설정
          let startHour = 11;
          let endHour = 24;
          
          if ([1, 2, 3].includes(dayOfWeek)) {
            // 월~수: 11am-8pm
            endHour = 20;
          } else if (dayOfWeek === 4) {
            // 목요일: 11am-11pm
            endHour = 23;
          } else if ([5, 6].includes(dayOfWeek)) {
            // 금/토: 11am-1am (23:30까지)
            endHour = 24;
          } else if (dayOfWeek === 0) {
            // 일요일: 5pm-11pm
            startHour = 17;
            endHour = 23;
          }
          
          // 모든 시간대 생성
          const allTimeSlots: string[] = [];
          for (let hour = startHour; hour < endHour; hour++) {
            allTimeSlots.push(`${String(hour).padStart(2, '0')}:00`);
            allTimeSlots.push(`${String(hour).padStart(2, '0')}:30`);
          }
          
          // 정렬 (자정 넘어가는 경우 고려)
          allTimeSlots.sort((a, b) => {
        const [ah, am] = a.split(':').map(Number);
        const [bh, bm] = b.split(':').map(Number);
        const aMinutes = ah * 60 + am;
        const bMinutes = bh * 60 + bm;
        // 자정 넘어가는 경우 처리
        const aAdj = ah < 6 ? aMinutes + 24 * 60 : aMinutes;
        const bAdj = bh < 6 ? bMinutes + 24 * 60 : bMinutes;
        return aAdj - bAdj;
      });

      // 각 방별로 사용 가능한 연속 시간대 찾기
      ['small1', 'small2', 'small3'].forEach((roomId) => {
        let availableStart: string | null = null;
        
        // 시간대를 올바른 순서로 정렬 (자정 넘어가는 경우 고려)
        const sortedTimeSlots = [...allTimeSlots].sort((a, b) => {
          const [ah, am] = a.split(':').map(Number);
          const [bh, bm] = b.split(':').map(Number);
          const aMinutes = ah * 60 + am;
          const bMinutes = bh * 60 + bm;
          // 자정 넘어가는 경우 처리 (00:00~05:59는 다음날로 간주)
          const aAdj = ah < 6 ? aMinutes + 24 * 60 : aMinutes;
          const bAdj = bh < 6 ? bMinutes + 24 * 60 : bMinutes;
          return aAdj - bAdj;
        });
        
        sortedTimeSlots.forEach((timeKey, index) => {
          const occupied = roomOccupancy[timeKey] || {};
          const isOccupied = occupied[roomId] === true;
          
          if (!isOccupied) {
            // 사용 가능한 시간대
            if (!availableStart) {
              availableStart = timeKey;
            }
          } else {
            // 사용 중인 시간대 - 이전에 시작한 구간 종료
            if (availableStart) {
              const [h, m] = timeKey.split(':').map(Number);
              let endH = h;
              let endM = m;
              // 이전 슬롯의 끝 시간 = 현재 슬롯의 시작 시간
              roomAvailability![roomId].push({
                startTime: availableStart,
                endTime: `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`,
              });
              availableStart = null;
            }
          }
          
          // 마지막 슬롯이고 사용 가능한 경우
          if (index === sortedTimeSlots.length - 1 && availableStart) {
            const [h, m] = timeKey.split(':').map(Number);
            let endH = h;
            let endM = m + 30;
            if (endM >= 60) {
              endM = 0;
              endH += 1;
              if (endH >= 24) endH = 0;
            }
            roomAvailability![roomId].push({
              startTime: availableStart,
              endTime: `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`,
            });
          }
        });
      });
    }

    return NextResponse.json({
      date,
      roomType: roomType || null, // 디버깅용
      busySlots: mergedBusySlots,
      roomAvailability: roomAvailability, // 각 방의 사용 가능 시간 (small 방인 경우만)
      debug: {
        roomTypeReceived: roomType,
        roomTypeProcessed: roomType || undefined,
        busySlotsCount: mergedBusySlots.length,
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

