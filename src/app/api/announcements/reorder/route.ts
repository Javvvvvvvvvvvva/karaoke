import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { checkAdminAuth } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const isAuthenticated = await checkAdminAuth();
    if (!isAuthenticated) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { announcements } = body;

    if (!announcements || !Array.isArray(announcements)) {
      return NextResponse.json(
        { error: 'Announcements array is required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // Update display_order for each announcement
    const updates = announcements.map((announcement: { id: string; display_order: number }, index: number) => {
      return supabaseAdmin
        .from('announcements')
        .update({ display_order: index })
        .eq('id', announcement.id);
    });

    await Promise.all(updates);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error reordering announcements:', error);
    return NextResponse.json(
      { error: 'Failed to reorder announcements', details: error.message },
      { status: 500 }
    );
  }
}




