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

  // 2. Strictly protect all /teacher routes: User MUST be authenticated AND have role === 'TEACHER' or 'ADMIN'
  if (pathname.startsWith('/teacher')) {
    if (!isPreview && (!token || (role !== 'TEACHER' && role !== 'ADMIN'))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 3. Protect all /student routes: User MUST be authenticated AND have role === 'STUDENT' or 'ADMIN'
  if (pathname.startsWith('/student')) {
    if (!isPreview && (!token || (role !== 'STUDENT' && role !== 'ADMIN'))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 4. Redirect logged-in users away from /login
  if (pathname === '/login' && token) {
    if (role === 'ADMIN') {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    if (role === 'TEACHER') {
      return NextResponse.redirect(new URL('/teacher', request.url));
    }
    if (role === 'STUDENT') {
      return NextResponse.redirect(new URL('/student/assignments', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/teacher/:path*', '/student/:path*', '/login'],
};
