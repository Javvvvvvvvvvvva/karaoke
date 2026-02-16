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
    const { backupData, dryRun = true } = body;

    if (!backupData || !Array.isArray(backupData)) {
      return NextResponse.json(
        { error: 'Backup data is required. Please provide the backup data from the fix-timezone operation.' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const rollbackResults: Array<{
      id: string;
      current_start_time: string;
      current_end_time: string;
      restored_start_time: string;
      restored_end_time: string;
      success: boolean;
      error?: string;
    }> = [];

    // 각 예약을 원래 값으로 복구
    for (const backup of backupData) {
      if (!backup.id || !backup.old_start_time || !backup.old_end_time) {
        continue;
      }

      // 현재 값 확인
      const { data: currentReservation, error: fetchError } = await supabaseAdmin
        .from('reservations')
        .select('start_time, end_time')
        .eq('id', backup.id)
        .single();

      if (fetchError) {
        rollbackResults.push({
          id: backup.id,
          current_start_time: 'unknown',
          current_end_time: 'unknown',
          restored_start_time: backup.old_start_time,
          restored_end_time: backup.old_end_time,
          success: false,
          error: fetchError.message,
        });
        continue;
      }

      const currentStartTime = currentReservation?.start_time;
      const currentEndTime = currentReservation?.end_time;

      // dryRun이 false이고 실제로 변경사항이 있으면 롤백
      if (!dryRun) {
        const { error: updateError } = await supabaseAdmin
          .from('reservations')
          .update({
            start_time: backup.old_start_time,
            end_time: backup.old_end_time,
          })
          .eq('id', backup.id);

        rollbackResults.push({
          id: backup.id,
          current_start_time: currentStartTime || 'unknown',
          current_end_time: currentEndTime || 'unknown',
          restored_start_time: backup.old_start_time,
          restored_end_time: backup.old_end_time,
          success: !updateError,
          error: updateError?.message,
        });
      } else {
        // Dry run: 변경사항만 확인
        rollbackResults.push({
          id: backup.id,
          current_start_time: currentStartTime || 'unknown',
          current_end_time: currentEndTime || 'unknown',
          restored_start_time: backup.old_start_time,
          restored_end_time: backup.old_end_time,
          success: true,
        });
      }
    }

    const successCount = rollbackResults.filter(r => r.success).length;
    const changedCount = rollbackResults.filter(r => 
      r.current_start_time !== r.restored_start_time || 
      r.current_end_time !== r.restored_end_time
    ).length;

    return NextResponse.json({
      message: dryRun
        ? `Dry run completed. ${changedCount} reservations would be rolled back.`
        : `Rolled back ${successCount} reservations.`,
      dryRun,
      total: rollbackResults.length,
      changed: changedCount,
      successful: successCount,
      results: rollbackResults,
    });
  } catch (error: any) {
    console.error('Error rolling back timezone:', error);
    return NextResponse.json(
      { error: 'Failed to rollback timezone', details: error.message },
      { status: 500 }
    );
  }
}

