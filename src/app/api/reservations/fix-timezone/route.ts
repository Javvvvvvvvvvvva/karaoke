import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { checkAdminAuth } from '@/lib/auth';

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

      // timestamptz already identifies an instant. Reinterpreting it as local
      // time cannot recover a historical booking's intended time and can corrupt it.
      const newStartTime = new Date(oldStartTime).toISOString();
      const newEndTime = new Date(oldEndTime).toISOString();
      const changed = Date.parse(oldStartTime) !== Date.parse(newStartTime) ||
        Date.parse(oldEndTime) !== Date.parse(newEndTime);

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
  } catch (error: unknown) {
    console.error('Error fixing timezone:', error);
    return NextResponse.json(
      { error: 'Failed to fix timezone', details: error instanceof Error ? error.message : undefined },
      { status: 500 }
    );
  }
}

