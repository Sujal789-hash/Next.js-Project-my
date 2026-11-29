import { NextResponse } from 'next/server';
import { IS_PRODUCTION } from '@/lib/environment';

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: 'Logged out successfully',
  });

  response.cookies.set('token', '', {
    httpOnly: true,
    secure: IS_PRODUCTION,
    sameSite: 'lax',
    expires: new Date(0),
    path: '/',
  });

  return response;
}
