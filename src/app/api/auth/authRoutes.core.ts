import { NextResponse } from 'next/server';

export interface AuthRouteSession {
  set(token: string): Promise<void>;
  clear(): Promise<void> | void;
  get(): Promise<string | null>;
}

export interface AuthRouteDeps {
  session: AuthRouteSession;
  verifyIdToken: (token: string, checkRevocation?: boolean) => Promise<unknown>;
  isProduction?: boolean;
}

export async function handleLoginPost(req: Request, deps: AuthRouteDeps) {
  let token: unknown;
  try {
    const body = (await req.json()) as { token?: unknown };
    token = body?.token;
  } catch {
    return NextResponse.json({ error: 'Token inválido' }, { status: 400 });
  }

  if (typeof token !== 'string' || !token.trim()) {
    return NextResponse.json({ error: 'Token ausente' }, { status: 400 });
  }

  try {
    const checkRevocation = deps.isProduction ?? process.env.NODE_ENV === 'production';
    const decoded = await deps.verifyIdToken(token, checkRevocation);
    await deps.session.set(token);
    return NextResponse.json({ user: decoded });
  } catch (e) {
    console.error('❌ [Login] Erro:', e instanceof Error ? e.message : 'Token inválido');
    return NextResponse.json({ error: 'Token inválido' }, { status: 401 });
  }
}

export async function handleLogoutPost(deps: Pick<AuthRouteDeps, 'session'>) {
  await deps.session.clear();
  return NextResponse.json({ ok: true });
}

export async function handleSessionGet(deps: Pick<AuthRouteDeps, 'session' | 'verifyIdToken'>) {
  const token = await deps.session.get();
  if (!token) return NextResponse.json({ authenticated: false }, { status: 401 });

  try {
    const decoded = await deps.verifyIdToken(token);
    return NextResponse.json({ authenticated: true, user: decoded });
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
}
