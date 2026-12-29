export interface CookieOptions {
  httpOnly?: boolean;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
  maxAge?: number;
  path?: string;
}

export interface SessionCookieStore {
  set(name: string, value: string, options?: CookieOptions): void;
  delete(name: string): void;
  get(name: string): { value: string } | undefined;
}

export interface SessionVerifierDeps<
  T extends { uid: string } = { uid: string; [key: string]: unknown },
> {
  getToken: () => Promise<string | null>;
  verifyIdToken: (token: string) => Promise<T>;
  getUserDoc: (uid: string) => Promise<{
    exists: boolean;
    data?: () => { role?: unknown; features?: unknown } | undefined;
  }>;
  isProduction?: boolean;
}

const ONE_DAY = 60 * 60 * 24;

export function createSessionService(
  getCookieStore: () => Promise<SessionCookieStore>,
  isProduction = process.env.NODE_ENV === 'production',
) {
  return {
    async set(token: string) {
      const cookieStore = await getCookieStore();
      cookieStore.set('session', token, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'strict',
        maxAge: ONE_DAY,
        path: '/',
      });
    },
    async clear() {
      const cookieStore = await getCookieStore();
      cookieStore.delete('session');
    },
    async get() {
      const cookieStore = await getCookieStore();
      return cookieStore.get('session')?.value ?? null;
    },
  };
}

export async function verifySessionWithDeps<T extends { uid: string }>(
  deps: SessionVerifierDeps<T>,
) {
  const token = await deps.getToken();
  if (!token) return null;

  try {
    const decoded = await deps.verifyIdToken(token);
    const userDoc = await deps.getUserDoc(decoded.uid);

    if (userDoc.exists) {
      const userData = userDoc.data?.();
      return {
        ...decoded,
        role: userData?.role || null,
        features: (userData?.features as string[] | undefined) ?? [],
      };
    }

    return { ...decoded, role: null, features: [] as string[] };
  } catch (error) {
    console.error('Session verification failed:', error);
    return null;
  }
}
