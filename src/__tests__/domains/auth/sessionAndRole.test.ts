/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import {
  handleLoginPost,
  handleLogoutPost,
  handleSessionGet,
} from '@/app/api/auth/authRoutes.core';
import {
  createSessionService,
  verifySessionWithDeps,
  type CookieOptions,
  type SessionCookieStore,
} from '@/domains/auth/services/sessionService.core';
import {
  createUserRoleService,
  type UserRoleStore,
} from '@/domains/auth/services/userRoleService.core';
import type { Role } from '@/features/auth/types/user';

function makeMemoryCookies(): {
  store: SessionCookieStore;
  lastSet: () => { name: string; value: string; options?: CookieOptions } | null;
} {
  const map = new Map<string, string>();
  let recorded: { name: string; value: string; options?: CookieOptions } | null = null;
  return {
    store: {
      set(name, value, options) {
        map.set(name, value);
        recorded = { name, value, options };
      },
      delete(name) {
        map.delete(name);
      },
      get(name) {
        const value = map.get(name);
        return value !== undefined ? { value } : undefined;
      },
    },
    lastSet: () => recorded,
  };
}

describe('domains/auth/sessionService.core', () => {
  it('sets, reads, and clears session cookies with environment-aware secure flag', async () => {
    const devMem = makeMemoryCookies();
    const devService = createSessionService(async () => devMem.store, false);

    expect(await devService.get()).toBeNull();
    await devService.set('tok-dev');
    expect(await devService.get()).toBe('tok-dev');
    expect(devMem.lastSet()?.options).toMatchObject({
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/',
    });

    await devService.clear();
    expect(await devService.get()).toBeNull();

    const prodMem = makeMemoryCookies();
    const prodService = createSessionService(async () => prodMem.store, true);
    await prodService.set('tok-prod');
    expect(prodMem.lastSet()?.options?.secure).toBe(true);
  });

  it('verifies tokens with user role/features and handles missing/invalid cases', async () => {
    expect(
      await verifySessionWithDeps({
        getToken: async () => null,
        verifyIdToken: async () => ({ uid: 'u1' }),
        getUserDoc: async () => ({ exists: false }),
      }),
    ).toBeNull();

    const withDoc = await verifySessionWithDeps({
      getToken: async () => 'valid',
      verifyIdToken: async () => ({ uid: 'u1', email: 'a@b.com' }),
      getUserDoc: async () => ({
        exists: true,
        data: () => ({ role: 'missionario', features: ['review:formation'] }),
      }),
    });
    expect(withDoc).toEqual({
      uid: 'u1',
      email: 'a@b.com',
      role: 'missionario',
      features: ['review:formation'],
    });

    const withEmptyDocFields = await verifySessionWithDeps({
      getToken: async () => 'valid',
      verifyIdToken: async () => ({ uid: 'u2' }),
      getUserDoc: async () => ({ exists: true, data: () => ({}) }),
    });
    expect(withEmptyDocFields).toEqual({ uid: 'u2', role: null, features: [] });

    const withoutDoc = await verifySessionWithDeps({
      getToken: async () => 'valid',
      verifyIdToken: async () => ({ uid: 'u3' }),
      getUserDoc: async () => ({ exists: false }),
    });
    expect(withoutDoc).toEqual({ uid: 'u3', role: null, features: [] });

    const originalError = console.error;
    console.error = () => {};
    try {
      const failed = await verifySessionWithDeps({
        getToken: async () => 'bad',
        verifyIdToken: async () => {
          throw new Error('expired');
        },
        getUserDoc: async () => ({ exists: false }),
      });
      expect(failed).toBeNull();
    } finally {
      console.error = originalError;
    }
  });
});

describe('app/api/auth/authRoutes.core', () => {
  function makeDeps(isProduction = false) {
    let savedToken: string | null = null;
    const checks: boolean[] = [];
    const session = {
      async set(token: string) {
        savedToken = token;
      },
      clear() {
        savedToken = null;
      },
      async get() {
        return savedToken;
      },
    };
    return {
      session,
      checks,
      isProduction,
      getSaved: () => savedToken,
      verifyIdToken: async (token: string, checkRevocation?: boolean) => {
        if (checkRevocation !== undefined) checks.push(checkRevocation);
        if (token === 'good-token') return { uid: 'u1', email: 'u1@test.dev' };
        if (token === 'non-error-throw') throw 'string failure';
        throw new Error('Invalid token');
      },
    };
  }

  it('handles login POST: 400 malformed JSON, 400 empty token, 401 invalid token, 200 valid', async () => {
    const deps = makeDeps(true);
    const originalError = console.error;
    console.error = () => {};
    try {
      const badJsonReq = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: '{invalid-json',
      });
      const badJsonRes = await handleLoginPost(badJsonReq, deps);
      expect(badJsonRes.status).toBe(400);

      const missingTokReq = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ token: '  ' }),
      });
      expect((await handleLoginPost(missingTokReq, deps)).status).toBe(400);

      const invalidTokReq = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ token: 'bad-token' }),
      });
      expect((await handleLoginPost(invalidTokReq, deps)).status).toBe(401);

      const nonErrReq = new NextRequest('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ token: 'non-error-throw' }),
      });
      expect((await handleLoginPost(nonErrReq, deps)).status).toBe(401);
    } finally {
      console.error = originalError;
    }

    const okReq = new NextRequest('http://localhost/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ token: 'good-token' }),
    });
    const okRes = await handleLoginPost(okReq, deps);
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ user: { uid: 'u1', email: 'u1@test.dev' } });
    expect(deps.getSaved()).toBe('good-token');
    expect(deps.checks).toContain(true);
  });

  it('handles logout POST and session GET across authenticated and unauthenticated states', async () => {
    const deps = makeDeps(false);

    expect((await handleSessionGet(deps)).status).toBe(401);

    await deps.session.set('good-token');
    const authed = await handleSessionGet(deps);
    expect(authed.status).toBe(200);
    expect(await authed.json()).toEqual({
      authenticated: true,
      user: { uid: 'u1', email: 'u1@test.dev' },
    });

    await deps.session.set('expired-token');
    const expired = await handleSessionGet(deps);
    expect(expired.status).toBe(401);
    expect(await expired.json()).toEqual({ authenticated: false });

    const logoutRes = await handleLogoutPost(deps);
    expect(logoutRes.status).toBe(200);
    expect(await logoutRes.json()).toEqual({ ok: true });
    expect(deps.getSaved()).toBeNull();
  });
});

describe('domains/auth/userRoleService', () => {
  it('sets, reads, checks roles, and propagates/falls back on store errors', async () => {
    const roles = new Map<string, Role>();
    let failWrites = false;
    let failReads = false;

    const store: UserRoleStore = {
      async setRole(userId, role) {
        if (failWrites) throw new Error('write error');
        roles.set(userId, role);
      },
      async getRole(userId) {
        if (failReads) throw new Error('read error');
        return roles.get(userId) ?? null;
      },
    };
    const svc = createUserRoleService(store);

    expect(await svc.getUserRole('u1')).toBeNull();
    await svc.setUserRole('u1', 'admin');
    expect(await svc.getUserRole('u1')).toBe('admin');
    expect(await svc.hasRole('u1', 'admin')).toBe(true);
    expect(await svc.hasRole('u1', 'recantiano')).toBe(false);
    expect(await svc.isAdmin('u1')).toBe(true);

    await svc.setUserRole('u2', 'missionario');
    expect(await svc.isAdmin('u2')).toBe(false);

    const originalError = console.error;
    console.error = () => {};
    try {
      failWrites = true;
      await expect(svc.setUserRole('u1', 'recantiano')).rejects.toThrow('write error');
      failReads = true;
      expect(await svc.getUserRole('u1')).toBeNull();
      expect(await svc.isAdmin('u1')).toBe(false);
    } finally {
      console.error = originalError;
    }
  });
});
