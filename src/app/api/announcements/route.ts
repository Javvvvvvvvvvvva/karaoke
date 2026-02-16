import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { checkAdminAuth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    // Get today's date in YYYY-MM-DD format (Chicago timezone)
    const now = new Date();
    const chicagoTime = new Date(now.toLocaleString('en-US', { timeZone: 'America/Chicago' }));
    const today = chicagoTime.toISOString().split('T')[0];

    // Get all active announcements
    // Sort by display_order first (if set), then by created_at
    const { data: announcements, error } = await supabase
      .from('announcements')
      .select('*')
      .eq('is_active', true)
      .order('display_order', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    // Filter announcements that are within their date range
    const activeAnnouncements = (announcements || []).filter((announcement) => {
      // If no date restrictions, always show
      if (!announcement.start_date && !announcement.end_date) {
        return true;
      }

      // Compare dates as strings (YYYY-MM-DD format)
      const startDate = announcement.start_date || '';
      const endDate = announcement.end_date || '';

      // If both dates are set, today must be between them (inclusive)
      if (startDate && endDate) {
        return today >= startDate && today <= endDate;
      }
      
      // If only start date, today must be >= start
      if (startDate && !endDate) {
        return today >= startDate;
      }
      
      // If only end date, today must be <= end
      if (!startDate && endDate) {
        return today <= endDate;
      }

      return true;
    });

    return NextResponse.json({ announcements: activeAnnouncements });
  } catch (error: any) {
    console.error('Error fetching announcements:', error);
    return NextResponse.json(
      { error: 'Failed to fetch announcements', details: error.message },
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
    const { title, message, is_active, start_date, end_date } = body;

    if (!title || !message) {
      return NextResponse.json(
        { error: 'Title and message are required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data: announcement, error } = await supabaseAdmin
      .from('announcements')
      .insert({
        title,
        message,
        is_active: is_active !== undefined ? is_active : true,
        start_date: start_date || null,
        end_date: end_date || null,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ announcement });
  } catch (error: any) {
    console.error('Error creating announcement:', error);
    return NextResponse.json(
      { error: 'Failed to create announcement', details: error.message },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const isAuthenticated = await checkAdminAuth();
    if (!isAuthenticated) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { id, title, message, is_active, start_date, end_date } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'ID is required' },
        { status: 400 }
      );
    }

    if (title !== undefined && !title) {
      return NextResponse.json(
        { error: 'Title is required' },
        { status: 400 }
      );
    }

    if (message !== undefined && !message) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();
    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (message !== undefined) updateData.message = message;
    if (is_active !== undefined) updateData.is_active = is_active;
    // Handle empty strings as null for dates
    if (start_date !== undefined) updateData.start_date = start_date && start_date.trim() !== '' ? start_date : null;
    if (end_date !== undefined) updateData.end_date = end_date && end_date.trim() !== '' ? end_date : null;

    console.log('Updating announcement:', id, updateData);

    const { data: announcement, error } = await supabaseAdmin
      .from('announcements')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Supabase error:', error);
      throw error;
    }

    return NextResponse.json({ announcement });
  } catch (error: any) {
    console.error('Error updating announcement:', error);
    return NextResponse.json(
      { error: 'Failed to update announcement', details: error.message },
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
      .from('announcements')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting announcement:', error);
    return NextResponse.json(
      { error: 'Failed to delete announcement', details: error.message },
      { status: 500 }
    );
  }
}

