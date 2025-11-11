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

    if (roomType) {
      const maxCapacity = roomType === 'small' ? 3 : 1;
      const supabase = getSupabaseAdmin();

      // 선택한 방 타입의 모든 방 ID 조회
      const { data: rooms } = await supabase
        .from('rooms')
        .select('id')
        .eq('type', roomType);

      const roomIds = (rooms || []).map(r => r.id);

      if (roomIds.length > 0) {
        // 해당 날짜의 pending/approved 예약 조회 (타입 기준: requested_room_type 또는 배정된 room_id의 타입)
        // 넓은 범위로 검색한 후 JavaScript에서 필터링
        const dayStart = `${date}T00:00:00-06:00`;
        const nextDayEnd = new Date(new Date(date).getTime() + 48 * 60 * 60 * 1000).toISOString();
        
        // DB에서는 pending만 조회 (approved는 이미 구글 캘린더에 있음 - 중복 방지)
        const { data: allReservations, error: resError } = await supabase
          .from('reservations')
          .select('start_time, end_time, room_id, status, requested_room_type, rooms(type)')
          .in('status', ['pending'])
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

        // 30분 단위로 집계 (America/Chicago 기준) - DB + 캘린더 합산
        const toChicagoTime = (iso: string): { hh: number; mm: number } => {
          const dt = new Date(iso);
          const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Chicago',
            hour: '2-digit', minute: '2-digit', hour12: false,
          }).formatToParts(dt);
          const hh = parseInt(parts.find(p => p.type==='hour')?.value || '0', 10);
          const mm = parseInt(parts.find(p => p.type==='minute')?.value || '0', 10);
          return { hh, mm };
        };

        const counts: Record<string, number> = {};
        
        // DB 예약 집계
        (reservations || []).forEach((res) => {
          const { hh: shInit, mm: smInit } = toChicagoTime(res.start_time);
          const { hh: eh, mm: em } = toChicagoTime(res.end_time);
          let sh = shInit; let sm = smInit;

          while (sh < eh || (sh === eh && sm < em)) {
            const key = `${String(sh).padStart(2,'0')}:${String(sm).padStart(2,'0')}`;
            counts[key] = (counts[key] || 0) + 1;
            sm += 30;
            if (sm >= 60) { sm = 0; sh += 1; }
          }
        });
        
        // 구글 캘린더 이벤트도 집계 (roomType과 일치하는 것만)
        const calendarEvents = (busySlots || []).filter((event: any) => {
          return event.roomType === roomType;
        });
        
        console.log(`📊 Found ${calendarEvents.length} calendar events for ${roomType} room`);
        
        calendarEvents.forEach((event: any) => {
          if (!event.start || !event.end) return;
          
          // ISO Date 객체로 직접 처리 (자정 넘어가는 경우 처리)
          let current = new Date(event.start);
          const endDate = new Date(event.end);
          
          while (current < endDate) {
            const { hh, mm } = toChicagoTime(current.toISOString());
            const key = `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
            counts[key] = (counts[key] || 0) + 1;
            
            // 30분 추가
            current = new Date(current.getTime() + 30 * 60 * 1000);
          }
        });

        console.log(`📊 Combined counts for ${roomType} room:`, counts);

        // counts가 용량을 초과/충족하는 구간을 busy로 변환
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

    return NextResponse.json({
      date,
      roomType: roomType || null, // 디버깅용
      busySlots: mergedBusySlots,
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

