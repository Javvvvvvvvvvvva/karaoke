import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { checkAdminAuth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    const { data: blockedDates, error } = await supabase
      .from('blocked_dates')
      .select('*')
      .order('date', { ascending: true });

    if (error) {
      throw error;
    }

    return NextResponse.json({ blockedDates: blockedDates || [] });
  } catch (error: any) {
    console.error('Error fetching blocked dates:', error);
    return NextResponse.json(
      { error: 'Failed to fetch blocked dates', details: error.message },
      { status: 500 }
    );
  }
}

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
    const { date, reason } = body;

    if (!date) {
      return NextResponse.json(
        { error: 'Date is required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: blockedDate, error } = await supabaseAdmin
      .from('blocked_dates')
      .insert({
        date,
        reason: reason || null,
      })
      .select()
      .single();

    if (error) {
      // If duplicate, return error message
      if (error.code === '23505') {
        return NextResponse.json(
          { error: 'This date is already blocked', details: `Date ${date} is already in the blocked dates list` },
          { status: 409 }
        );
      }
      throw error;
    }

    return NextResponse.json({ blockedDate });
  } catch (error: any) {
    console.error('Error creating blocked date:', error);
    return NextResponse.json(
      { error: 'Failed to create blocked date', details: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const isAuthenticated = await checkAdminAuth();
    if (!isAuthenticated) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'ID is required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { error } = await supabaseAdmin
      .from('blocked_dates')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting blocked date:', error);
    return NextResponse.json(
      { error: 'Failed to delete blocked date', details: error.message },
      { status: 500 }
    );
  }
}

