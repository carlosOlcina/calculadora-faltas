import { type NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE_NAME,
  REFRESH_TOKEN_COOKIE_NAME,
} from '@/lib/const/auth';
import { extractRefreshToken } from '@/lib/server/auth';
import { handleRouteError } from '@/lib/server/route-helpers';
import { revokeRefreshToken } from '@/lib/server/session';

export async function POST(request: NextRequest) {
  try {
    const refreshToken = await extractRefreshToken(request);

    if (refreshToken) {
      await revokeRefreshToken(refreshToken);
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const response = NextResponse.json({ ok: true });

    const clearCookieOptions = {
      httpOnly: true,
      sameSite: 'lax' as const,
      path: '/',
      secure: isProduction,
      maxAge: 0,
    };

    response.cookies.set(ACCESS_TOKEN_COOKIE_NAME, '', clearCookieOptions);
    response.cookies.set(REFRESH_TOKEN_COOKIE_NAME, '', clearCookieOptions);

    return response;
  } catch (error) {
    return handleRouteError(error, 'POST /api/users/log-out');
  }
}
