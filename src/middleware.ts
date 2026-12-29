import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { classifyMiddlewareRoute } from './middleware.core';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const routeKind = classifyMiddlewareRoute(pathname);

  switch (routeKind) {
    case 'static':
    case 'auth':
    case 'app':
    case 'public':
      return NextResponse.next();
  }
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
