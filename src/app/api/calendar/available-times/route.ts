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
    const busySlots = await getBusyTimes(date, roomType || undefined);
    console.log(`📅 API: Got ${busySlots?.length || 0} busy slots`);
    if (busySlots && busySlots.length > 0) {
      console.log(`📅 API: Busy slots:`, JSON.stringify(busySlots, null, 2));
    }

    // ===============================
    // DB 예약(대기+승인)도 함께 집계하여 차단
    // ===============================
    let dbBusySlots: Array<{ startTime: string; endTime: string }> = [];
    const calendarBusySlots: Array<{ startTime: string; endTime: string }> = (busySlots || [])
      .filter((slot: any): slot is { startTime: string; endTime: string } => !!slot && typeof slot === 'object' && 'startTime' in slot && 'endTime' in slot)
      .map((s: any) => ({ startTime: s.startTime, endTime: s.endTime }));
    let mergedBusySlots: Array<{ startTime: string; endTime: string }> = calendarBusySlots;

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
        const dayStart = `${date}T00:00:00`;
        const dayEnd = `${date}T23:59:59`;
        const { data: reservations } = await supabase
          .from('reservations')
          .select('start_time, end_time, room_id, status, requested_room_type')
          .in('status', ['pending', 'approved'])
          .or(
            [
              `requested_room_type.eq.${roomType}`,
              `room_id.in.(${roomIds.join(',')})`,
            ].join(',')
          )
          .gte('start_time', dayStart)
          .lte('end_time', dayEnd);

        // 30분 단위로 집계 (America/Chicago 기준)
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

        // counts가 용량을 초과/충족하는 구간을 busy로 변환
        const timeKeys = Object.keys(counts).sort();
        let rangeStart: string | null = null;
        let rangeEnd: string | null = null;
        timeKeys.forEach((t) => {
          const c = counts[t] || 0;
          if (c >= maxCapacity) {
            if (!rangeStart) rangeStart = t;
            rangeEnd = t;
          } else {
            if (rangeStart && rangeEnd) {
              dbBusySlots.push({ startTime: rangeStart, endTime: rangeEnd });
            }
            rangeStart = null; rangeEnd = null;
          }
        });
        if (rangeStart && rangeEnd) {
          dbBusySlots.push({ startTime: rangeStart, endTime: rangeEnd });
        }
      }

      // 캘린더 busy와 DB busy를 합집합으로 병합
      const toKeySet = (slots: Array<{startTime:string; endTime:string}>) => {
        const set = new Set<string>();
        slots.forEach(({ startTime, endTime }) => {
          let [h, m] = startTime.split(':').map(Number);
          const [eh, em] = endTime.split(':').map(Number);
          while (h < eh || (h === eh && m < em)) {
            set.add(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);
            m += 30; if (m >= 60) { m = 0; h += 1; }
          }
        });
        return set;
      };

      const calSet = toKeySet(mergedBusySlots);
      const dbSet = toKeySet(dbBusySlots);
      const unionKeys = new Set<string>([...calSet, ...dbSet]);

      // 키들을 연속 구간으로 재조립
      const sorted = Array.from(unionKeys).sort();
      let curStart: string | null = null;
      let curEnd: string | null = null;
      const merged: Array<{ startTime: string; endTime: string }> = [];
      sorted.forEach((t, idx) => {
        if (!curStart) { curStart = t; curEnd = t; return; }
        // 이전 슬롯과 30분 연속인지 확인
        const [ph, pm] = (curEnd as string).split(':').map(Number);
        let nh = ph; let nm = pm + 30; if (nm >= 60) { nm = 0; nh += 1; }
        const expect = `${String(nh).padStart(2,'0')}:${String(nm).padStart(2,'0')}`;
        if (t === expect) {
          curEnd = t;
        } else {
          merged.push({ startTime: curStart as string, endTime: curEnd as string });
          curStart = t; curEnd = t;
        }
        if (idx === sorted.length - 1) {
          merged.push({ startTime: curStart as string, endTime: curEnd as string });
        }
      });

      mergedBusySlots = merged;
    }

    return NextResponse.json({
      date,
      roomType: roomType || null, // 디버깅용
      busySlots: mergedBusySlots,
      debug: {
        roomTypeReceived: roomType,
        roomTypeProcessed: roomType || undefined,
        busySlotsCount: mergedBusySlots.length,
        dbBusySlotsCount: dbBusySlots.length,
        calendarBusySlotsCount: calendarBusySlots.length,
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

