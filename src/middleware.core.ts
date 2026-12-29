export type MiddlewareRouteKind = 'static' | 'auth' | 'app' | 'public';

export function classifyMiddlewareRoute(pathname: string): MiddlewareRouteKind {
  if (pathname.startsWith('/_next') || pathname.startsWith('/api') || pathname.includes('.')) {
    return 'static';
  }

  if (pathname.startsWith('/app/login') || pathname.startsWith('/app/register')) {
    return 'auth';
  }

  if (pathname.startsWith('/app')) {
    return 'app';
  }

  return 'public';
}
