import { NextResponse } from 'next/server';
import { loginSchema } from '@/lib/validations/authSchema';
import { comparePassword, signJwtToken } from '@/lib/auth';
import { findUserByEmail } from '@/lib/dataService';
import { IS_PRODUCTION } from '@/lib/environment';

export async function POST(request) {
  try {
    const body = await request.json();

    const validation = loginSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { success: false, errors: validation.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { email, password } = validation.data;
    const user = await findUserByEmail(email);

    // Generic failure text avoids disclosing which accounts exist.
    if (!user || user.status === 'suspended') {
      return NextResponse.json(
        { success: false, message: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Supports records that use either `password` (Mongoose) or `passwordHash`
    // (legacy local demo records).
    const storedHash = user.password || user.passwordHash;
    const isValid = await comparePassword(password, storedHash);

    if (!isValid) {
      return NextResponse.json(
        { success: false, message: 'Invalid email or password' },
        { status: 401 }
      );
    }

    const token = signJwtToken({
      id: user._id,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
    });

    const response = NextResponse.json({
      success: true,
      message: 'Signed in successfully',
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
    });

    response.cookies.set('token', token, {
      httpOnly: true,
      secure: IS_PRODUCTION,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error.name || error.message || 'UnknownError');
    return NextResponse.json(
      { success: false, message: 'Internal server error during authentication' },
      { status: 500 }
    );
  }
}
