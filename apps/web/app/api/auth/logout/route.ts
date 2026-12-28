import { NextRequest, NextResponse } from 'next/server';

/**
 * Same-origin cookie clearing endpoint for reliable sign-out.
 * Ensures the HttpOnly `lpf_auth_token` cookie is always cleared on the web origin
 * even if the Express API is unreachable, restarting, or slow.
 */
export async function POST(request: NextRequest) {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'same-site' && fetchSite !== 'none') {
    return NextResponse.json(
      { success: false, error: { code: 'CSRF_BLOCKED', message: 'Cross-site logout blocked.' } },
      { status: 403 }
    );
  }

  const response = NextResponse.json({
    success: true,
    data: { message: 'Session cookies cleared.' },
  });

  const isProd = process.env.NODE_ENV === 'production';
  response.cookies.set('lpf_auth_token', '', {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  response.cookies.set('lpf_auth_role', '', {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });

  return response;
}
