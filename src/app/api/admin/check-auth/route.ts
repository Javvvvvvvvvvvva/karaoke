import { NextRequest, NextResponse } from 'next/server';
import { checkAdminAuth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const isAuthenticated = await checkAdminAuth();
    return NextResponse.json({ authenticated: isAuthenticated });
  } catch (error: any) {
    console.error('Error checking auth:', error);
    return NextResponse.json({ authenticated: false });
  }
}

