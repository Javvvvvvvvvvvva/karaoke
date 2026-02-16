import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { checkAdminAuth } from '@/lib/auth';

// Helper: 특정 날짜/시간의 Chicago 오프셋 계산 (CST/CDT)
const getChicagoOffset = (dateStr: string, timeStr: string): string => {
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = timeStr.split(':').map(Number);
  
  const dateObj = new Date(year, month - 1, day);
  const monthNum = month; // 1-12
  const dayNum = day;
  const dayOfWeek = dateObj.getDay(); // 0=Sunday
  
  // DST 계산: 3월 둘째 주 일요일 2:00 AM ~ 11월 첫째 주 일요일 2:00 AM
  let isDST = false;
  if (monthNum > 3 && monthNum < 11) {
    // 4월~10월은 확실히 DST
    isDST = true;
  } else if (monthNum === 3) {
    // 3월: 둘째 주 일요일 2:00 AM 이후
    // 둘째 주 일요일 = 8일부터 14일 사이의 일요일
    const secondSunday = 8 + (7 - dayOfWeek) % 7;
    if (dayNum > secondSunday || (dayNum === secondSunday && hour >= 2)) {
      isDST = true;
    }
  } else if (monthNum === 11) {
    // 11월: 첫째 주 일요일 2:00 AM 이전
    // 첫째 주 일요일 = 1일부터 7일 사이의 일요일
    const firstSunday = 1 + (7 - dayOfWeek) % 7;
    if (dayNum < firstSunday || (dayNum === firstSunday && hour < 2)) {
      isDST = true;
    }
  }
  
  // CST = UTC-6, CDT = UTC-5
  const offsetHours = isDST ? -5 : -6;
  const sign = offsetHours >= 0 ? '+' : '-';
  const abs = Math.abs(offsetHours);
  return `${sign}${String(abs).padStart(2, '0')}:00`;
};

// Helper: UTC 시간을 Chicago 시간으로 변환
const utcToChicago = (utcTime: string): { date: string; time: string } => {
  const date = new Date(utcTime);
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
  const year = parts.find(p => p.type === 'year')?.value || '';
  const month = parts.find(p => p.type === 'month')?.value || '';
  const day = parts.find(p => p.type === 'day')?.value || '';
  const hour = parts.find(p => p.type === 'hour')?.value || '';
  const minute = parts.find(p => p.type === 'minute')?.value || '';
  
  return {
    date: `${year}-${month}-${day}`,
    time: `${hour}:${minute}`,
  };
};

// Helper: Chicago 시간을 UTC로 변환
const chicagoToUtc = (dateStr: string, timeStr: string): string => {
  const offset = getChicagoOffset(dateStr, timeStr);
  return `${dateStr}T${timeStr}:00${offset}`;
};

export async function POST(request: NextRequest) {
  try {
    // Admin 인증 확인
    const isAuthenticated = await checkAdminAuth();
    if (!isAuthenticated) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { dryRun = true, limit = 100 } = body; // dryRun: true면 실제 업데이트 안 함

    const supabaseAdmin = getSupabaseAdmin();

    // 모든 예약 조회 (최근 것부터)
    const { data: reservations, error: fetchError } = await supabaseAdmin
      .from('reservations')
      .select('id, start_time, end_time, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (fetchError) {
      throw fetchError;
    }

    if (!reservations || reservations.length === 0) {
      return NextResponse.json({
        message: 'No reservations found',
        fixed: [],
      });
    }

    const fixedReservations: Array<{
      id: string;
      old_start_time: string;
      old_end_time: string;
      new_start_time: string;
      new_end_time: string;
      changed: boolean;
    }> = [];

    // 각 예약의 시간 확인 및 수정
    for (const reservation of reservations) {
      const oldStartTime = reservation.start_time;
      const oldEndTime = reservation.end_time;

      // UTC 시간을 Chicago 시간으로 변환
      const startChicago = utcToChicago(oldStartTime);
      const endChicago = utcToChicago(oldEndTime);

      // 올바른 오프셋으로 다시 UTC로 변환
      const newStartTime = chicagoToUtc(startChicago.date, startChicago.time);
      const newEndTime = chicagoToUtc(endChicago.date, endChicago.time);

      const changed = oldStartTime !== newStartTime || oldEndTime !== newEndTime;

      fixedReservations.push({
        id: reservation.id,
        old_start_time: oldStartTime,
        old_end_time: oldEndTime,
        new_start_time: newStartTime,
        new_end_time: newEndTime,
        changed,
      });

      // dryRun이 false이고 변경사항이 있으면 업데이트
      if (!dryRun && changed) {
        const { error: updateError } = await supabaseAdmin
          .from('reservations')
          .update({
            start_time: newStartTime,
            end_time: newEndTime,
          })
          .eq('id', reservation.id);

        if (updateError) {
          console.error(`Error updating reservation ${reservation.id}:`, updateError);
        }
      }
    }

    const changedCount = fixedReservations.filter(r => r.changed).length;

    return NextResponse.json({
      message: dryRun 
        ? `Dry run completed. ${changedCount} reservations would be updated.` 
        : `Fixed ${changedCount} reservations.`,
      dryRun,
      total: reservations.length,
      changed: changedCount,
      reservations: fixedReservations,
    });
  } catch (error: any) {
    console.error('Error fixing timezone:', error);
    return NextResponse.json(
      { error: 'Failed to fix timezone', details: error.message },
      { status: 500 }
    );
  }
}

