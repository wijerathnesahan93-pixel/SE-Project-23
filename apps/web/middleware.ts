import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('lpf_auth_token')?.value;
  const role = request.cookies.get('lpf_auth_role')?.value;

  // 1. Strictly protect all /admin routes: User MUST be authenticated AND have role === 'ADMIN'
  if (pathname.startsWith('/admin')) {
    if (!token || role !== 'ADMIN') {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 2. Strictly protect all /teacher routes: User MUST be authenticated AND have role === 'TEACHER' or 'ADMIN'
  if (pathname.startsWith('/teacher')) {
    if (!token || (role !== 'TEACHER' && role !== 'ADMIN')) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 3. Strictly protect all /student routes: User MUST be authenticated AND have role === 'STUDENT' or 'ADMIN'
  if (pathname.startsWith('/student')) {
    if (!token || (role !== 'STUDENT' && role !== 'ADMIN')) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 4. Strictly protect all /parent routes: User MUST be authenticated AND have role === 'PARENT' or 'ADMIN'
  if (pathname.startsWith('/parent')) {
    if (!token || (role !== 'PARENT' && role !== 'ADMIN')) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 5. Redirect logged-in users away from / and /login
  if ((pathname === '/login' || pathname === '/') && token) {
    if (role === 'ADMIN') {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    if (role === 'TEACHER') {
      return NextResponse.redirect(new URL('/teacher', request.url));
    }
    if (role === 'STUDENT') {
      return NextResponse.redirect(new URL('/student/home', request.url));
    }
    if (role === 'PARENT') {
      return NextResponse.redirect(new URL('/parent/dashboard', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/admin/:path*', '/teacher/:path*', '/student/:path*', '/parent/:path*', '/login'],
};
