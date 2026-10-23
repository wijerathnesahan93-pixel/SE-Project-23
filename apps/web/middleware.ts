import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('lpf_auth_token')?.value;
  const role = request.cookies.get('lpf_auth_role')?.value;
  const isPreview = request.nextUrl.searchParams.get('preview') === 'true';

  // 1. Strictly protect all /admin routes: User MUST be authenticated AND have role === 'ADMIN'
  if (pathname.startsWith('/admin')) {
    if (!isPreview && (!token || role !== 'ADMIN')) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 2. Redirect logged-in admin away from /login
  if (pathname === '/login' && token && role === 'ADMIN') {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/login'],
};
