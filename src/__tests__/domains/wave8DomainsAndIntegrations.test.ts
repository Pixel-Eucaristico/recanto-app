/**
 * @jest-environment node
 */
import { generateKeyPairSync } from 'node:crypto';
import type { App, Credential } from 'firebase-admin/app';
import {
  initFirebaseAdminApp,
  type FirebaseAdminInitDeps,
} from '@/domains/auth/services/firebaseAdmin.core';
import {
  createSessionService,
  verifySessionWithDeps,
  type SessionCookieStore,
} from '@/domains/auth/services/sessionService.core';
import { verifySession } from '@/domains/auth/services/sessionService';
import { createUserRoleService } from '@/domains/auth/services/userRoleService.core';
import {
  loginWithFacebook,
  loginWithGoogle,
  loginWithTwitter,
  logout,
} from '@/domains/auth/services/firebaseClient';
import {
  GoogleCalendarService,
  type GoogleCalendarServiceDeps,
} from '@/integrations/google-calendar/GoogleCalendarService';
import {
  GoogleYouTubeService,
  type GoogleYouTubeServiceDeps,
} from '@/integrations/google-youtube/GoogleYouTubeService';
import { SendEmail, UploadFile } from '@/integrations/Core';
import type { Role } from '@/features/auth/types/user';
import type { GoogleCalendarConfig, GoogleCalendarTokens } from '@/types/google-calendar';
import type { YouTubeTokens } from '@/integrations/google-youtube/GoogleYouTubeService.core';
import { Readable } from 'node:stream';

function createEphemeralPem(): string {
  const { privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  });
  return privateKey;
}

describe('Wave 8 — Domains & Integrations DI Coverage', () => {
  it('initFirebaseAdminApp cobre reuse, JSON key, fallback inválido e variáveis individuais', () => {
    const fakeApp = { name: '[DEFAULT]' } as unknown as App;
    const reused = initFirebaseAdminApp(process.env, {
      getAppsFn: () => [fakeApp],
    });
    expect(reused).toBe(fakeApp);

    const pem = createEphemeralPem();
    const jsonApp = initFirebaseAdminApp(
      {
        NODE_ENV: 'test',
        FIREBASE_SERVICE_ACCOUNT_KEY: JSON.stringify({
          project_id: 'recanto-test',
          client_email: 'test@recanto-test.iam.gserviceaccount.com',
          private_key: pem,
        }),
      } as unknown as NodeJS.ProcessEnv,
      {
        getAppsFn: () => [],
        certFn: (acc) => acc as unknown as Credential,
        initializeAppFn: ({ credential }) => ({ options: credential }) as unknown as App,
      },
    );
    expect(jsonApp).toBeTruthy();

    const fallbackCatchApp = initFirebaseAdminApp(
      {
        NODE_ENV: 'test',
        FIREBASE_SERVICE_ACCOUNT_KEY: '{not-valid-json',
        FIREBASE_PROJECT_ID: '"recanto-fallback"',
        FIREBASE_CLIENT_EMAIL: '"fb@recanto.org"',
        FIREBASE_PRIVATE_KEY: `"${pem.replace(/\n/g, '\\n')}"`,
      } as unknown as NodeJS.ProcessEnv,
      {
        getAppsFn: () => [],
        certFn: (acc) => acc as unknown as Credential,
        initializeAppFn: ({ credential }) => ({ options: credential }) as unknown as App,
      },
    );
    expect(fallbackCatchApp).toBeTruthy();

    const missingKeyApp = initFirebaseAdminApp(
      {
        NODE_ENV: 'test',
        FIREBASE_PROJECT_ID: 'recanto-min',
        FIREBASE_CLIENT_EMAIL: 'min@recanto.org',
        FIREBASE_PRIVATE_KEY: '',
      } as unknown as NodeJS.ProcessEnv,
      {
        getAppsFn: () => [],
        certFn: (acc) => acc as unknown as Credential,
        initializeAppFn: ({ credential }) => ({ options: credential }) as unknown as App,
      },
    );
    expect(missingKeyApp).toBeTruthy();
  });

  it('does not log private key contents in either fallback initialization path', () => {
    const pem = createEphemeralPem();
    const messages: string[] = [];
    const logger: Pick<Console, 'log' | 'warn' | 'error'> = {
      log: (...args) => messages.push(args.map(String).join(' ')),
      warn: (...args) => messages.push(args.map(String).join(' ')),
      error: (...args) => messages.push(args.map(String).join(' ')),
    };
    const deps: FirebaseAdminInitDeps = {
      getAppsFn: () => [],
      certFn: (account) => account as Credential,
      initializeAppFn: ({ credential }) => ({ options: credential }) as unknown as App,
      logger,
    };

    const fallbackEnv = {
      NODE_ENV: 'test',
      FIREBASE_SERVICE_ACCOUNT_KEY: '{not-valid-json',
      FIREBASE_PROJECT_ID: 'recanto-fallback',
      FIREBASE_CLIENT_EMAIL: 'fb@recanto.org',
      FIREBASE_PRIVATE_KEY: pem,
    } as unknown as NodeJS.ProcessEnv;
    initFirebaseAdminApp(fallbackEnv, deps);

    const individualEnv = {
      NODE_ENV: 'test',
      FIREBASE_PROJECT_ID: 'recanto-individual',
      FIREBASE_CLIENT_EMAIL: 'individual@recanto.org',
      FIREBASE_PRIVATE_KEY: pem,
    } as unknown as NodeJS.ProcessEnv;
    initFirebaseAdminApp(individualEnv, deps);

    const loggedKeyMaterial = messages.some(
      (message) => message.includes(pem) || message.includes('-----BEGIN PRIVATE KEY-----'),
    );
    expect(loggedKeyMaterial).toBe(false);
    expect(messages.filter((message) => message.includes('KeyLen:'))).toHaveLength(2);
  });

  it('sessionService e userRoleService cobrem cookies, verificação de token e roles', async () => {
    const cookieMap = new Map<string, string>();
    const store: SessionCookieStore = {
      set: (n, v) => cookieMap.set(n, v),
      delete: (n) => {
        cookieMap.delete(n);
      },
      get: (n) => (cookieMap.has(n) ? { value: cookieMap.get(n)! } : undefined),
    };
    const sess = createSessionService(async () => store, true);
    expect(await sess.get()).toBeNull();
    await sess.set('tok-1');
    expect(await sess.get()).toBe('tok-1');
    await sess.clear();
    expect(await sess.get()).toBeNull();

    expect(
      await verifySessionWithDeps({
        getToken: async () => null,
        verifyIdToken: async () => ({ uid: 'u1' }),
        getUserDoc: async () => ({ exists: false }),
      }),
    ).toBeNull();

    const verifiedDoc = await verifySession({
      getToken: async () => 'tok-valid',
      verifyIdToken: async () => ({ uid: 'u1', email: 'ana@recanto.org' }),
      getUserDoc: async () => ({
        exists: true,
        data: () => ({ role: 'admin', features: ['manage:cms'] }),
      }),
    });
    expect(verifiedDoc).toMatchObject({ uid: 'u1', role: 'admin', features: ['manage:cms'] });

    const verifiedNoDoc = await verifySessionWithDeps({
      getToken: async () => 'tok-valid',
      verifyIdToken: async () => ({ uid: 'u2' }),
      getUserDoc: async () => ({ exists: false }),
    });
    expect(verifiedNoDoc).toEqual({ uid: 'u2', role: null, features: [] });

    expect(
      await verifySessionWithDeps({
        getToken: async () => 'bad',
        verifyIdToken: async () => {
          throw new Error('expired');
        },
        getUserDoc: async () => ({ exists: false }),
      }),
    ).toBeNull();

    const roles = new Map<string, Role>();
    let failRole = false;
    const roleSvc = createUserRoleService({
      setRole: async (uid, role) => {
        if (failRole) throw new Error('db fail');
        roles.set(uid, role);
      },
      getRole: async (uid) => {
        if (failRole) throw new Error('db fail');
        return roles.get(uid) ?? null;
      },
    });
    await roleSvc.setUserRole('u1', 'admin');
    expect(await roleSvc.getUserRole('u1')).toBe('admin');
    expect(await roleSvc.isAdmin('u1')).toBe(true);
    expect(await roleSvc.hasRole('u1', 'recantiano')).toBe(false);
    failRole = true;
    await expect(roleSvc.setUserRole('u1', 'visitante')).rejects.toThrow('db fail');
    expect(await roleSvc.getUserRole('u1')).toBeNull();
  });

  it('GoogleCalendarService, GoogleYouTubeService e Core operam via DI in-memory', async () => {
    const configs = new Map<string, GoogleCalendarConfig>();
    const eventsDb = new Map<string, Record<string, unknown>>([
      [
        'ev-1',
        {
          id: 'ev-1',
          title: 'Adoração',
          google_calendar_id: 'gcal-1',
          start: '2026-05-01T18:00:00Z',
          end: '2026-05-01T19:00:00Z',
        },
      ],
    ]);

    const calDeps: GoogleCalendarServiceDeps = {
      oauth2Client: {
        generateAuthUrl: ({ state }) => `https://accounts.google.com/auth?state=${state}`,
        getToken: async () => ({
          tokens: { access_token: 'acc', refresh_token: 'ref', expiry_date: 9999999999999 },
        }),
        setCredentials: () => {},
        refreshAccessToken: async () => ({
          credentials: { access_token: 'acc-2', refresh_token: 'ref', expiry_date: 9999999999999 },
        }),
      },
      calendar: {
        listCalendars: async () => ({
          data: {
            items: [{ id: 'primary', summary: 'Recanto', primary: true }],
          },
        }),
        insertCalendar: async () => ({ data: { id: 'cal-custom' } }),
        listEvents: async () => ({
          data: {
            items: [
              {
                id: 'gcal-new',
                summary: 'Missa',
                description: 'Celebração',
                start: { dateTime: '2026-06-01T10:00:00Z' },
                end: { dateTime: '2026-06-01T11:00:00Z' },
                status: 'confirmed',
              },
            ],
          },
        }),
        insertEvent: async () => ({ data: { id: 'g-created' } }),
        updateEvent: async () => {},
        deleteEvent: async () => {},
        watchEvents: async () => ({
          data: { id: 'ch-1', resourceId: 'res-1', expiration: '123456' },
        }),
        stopChannel: async () => {},
      },
      loadFirestore: async () => ({
        saveConfig: async (uid, cfg) => {
          configs.set(uid, { ...(configs.get(uid) ?? {}), ...(cfg as GoogleCalendarConfig) });
        },
        deleteConfig: async (uid) => {
          configs.delete(uid);
        },
        getConfig: async (uid) => configs.get(uid) ?? null,
        listSyncedEvents: async () =>
          Array.from(eventsDb.entries()).map(([id, d]) => ({ id, ...d })),
        updateEventDoc: async (id, d) => {
          eventsDb.set(id, { ...(eventsDb.get(id) ?? {}), ...d });
        },
        addEventDoc: async (d) => {
          eventsDb.set('ev-2', d);
          return { id: 'ev-2' };
        },
      }),
    };

    const gcal = new GoogleCalendarService(calDeps);
    expect(gcal.getAuthUrl('u1')).toContain('https://accounts.google.com/auth');
    const toks = (await gcal.getTokensFromCode('code-1')) as GoogleCalendarTokens;
    expect(toks.access_token).toBe('acc');
    gcal.setCredentials(toks);
    await gcal.refreshAccessToken('ref');

    await gcal.saveConfig('u1', {
      calendarId: 'primary',
      syncEnabled: true,
      tokens: toks,
    });
    expect((await gcal.getConfig('u1'))?.calendarId).toBe('primary');
    expect(await gcal.listCalendars(toks)).toHaveLength(1);
    expect(await gcal.createCustomCalendar(toks, 'Comunidade')).toBe('cal-custom');
    expect(await gcal.createRecantoCalendar(toks)).toBe('cal-custom');
    expect(await gcal.fetchGoogleCalendarEvents('primary', toks)).toHaveLength(1);
    const syncRes = await gcal.syncFromGoogleCalendar('u1');
    expect(syncRes.eventsAdded).toBe(1);

    const cfg = (await gcal.getConfig('u1'))!;
    expect(
      await gcal.createEventInGoogle(
        {
          id: 'ev-3',
          title: 'Grupo',
          description: '',
          type: 'oracao',
          start: '2026-07-01T19:00:00Z',
          end: '2026-07-01T20:00:00Z',
          is_public: true,
          target_audience: ['recantiano'],
          created_by: 'u1',
          created_at: '',
        },
        cfg,
      ),
    ).toBe('g-created');
    await gcal.updateEventInGoogle(
      {
        id: 'ev-1',
        google_calendar_id: 'gcal-1',
        title: 'Adoração 2',
        description: '',
        type: 'oracao',
        start: '2026-07-01T19:00:00Z',
        end: '2026-07-01T20:00:00Z',
        is_public: true,
        target_audience: ['recantiano'],
        created_by: 'u1',
        created_at: '',
      },
      cfg,
    );
    await gcal.deleteEventFromGoogle('gcal-1', cfg);
    const hook = await gcal.setupWebhook('u1', 'primary', toks);
    expect(hook.channelId).toBe('ch-1');
    await gcal.stopWebhook('ch-1', 'res-1');
    await gcal.deleteConfig('u1');

    // GoogleYouTubeService
    const ytTokens = new Map<string, YouTubeTokens>();
    const ytDeps: GoogleYouTubeServiceDeps = {
      oauth2Client: {
        generateAuthUrl: ({ state }) => `https://yt.auth?state=${state}`,
        getToken: async () => ({
          tokens: { access_token: 'yt-acc', refresh_token: 'yt-ref', expiry_date: 9999999999999 },
        }),
        setCredentials: () => {},
        refreshAccessToken: async () => ({
          credentials: { access_token: 'yt-acc2', refresh_token: 'yt-ref' },
        }),
      },
      createYouTubeApi: () => ({
        getUploadsPlaylistId: async () => 'UU-1',
        listPlaylistVideoIds: async () => ['vid-1'],
        listVideosByIds: async () => [
          {
            id: 'vid-1',
            snippet: {
              title: 'Formação 1',
              description: 'Desc',
              publishedAt: '2026-01-01T00:00:00Z',
              thumbnails: { medium: { url: 'https://img/thumb.jpg' } },
            },
            contentDetails: { duration: 'PT2M30S' },
            status: { privacyStatus: 'unlisted' },
          },
        ],
        insertVideo: async ({ snippet }) => ({
          id: 'vid-up',
          snippet: { title: snippet.title, description: snippet.description },
          contentDetails: { duration: 'PT1M0S' },
          status: { privacyStatus: 'unlisted' },
        }),
      }),
      loadTokenStore: async () => ({
        saveTokens: async (uid, t) => {
          ytTokens.set(uid, t);
        },
        getTokens: async (uid) => ytTokens.get(uid) ?? null,
        deleteTokens: async (uid) => {
          ytTokens.delete(uid);
        },
      }),
    };

    const yt = new GoogleYouTubeService(ytDeps);
    expect(yt.getAuthUrl('u1', '/app')).toContain('https://yt.auth');
    const ytTok = await yt.getTokensFromCode('c1');
    await yt.saveTokens('u1', ytTok);
    expect((await yt.getTokens('u1'))?.access_token).toBe('yt-acc');
    expect(await yt.listMyVideos('u1')).toHaveLength(1);
    expect((await yt.getVideoMetadata('u1', 'vid-1'))?.durationSeconds).toBe(150);
    await expect(
      yt.createResumableSession('u1', { title: 'Aula', fileSize: 100, mimeType: 'video/mp4' }),
    ).rejects.toThrow();
    const uploaded = await yt.uploadVideo('u1', {
      title: 'Aula 1',
      body: Readable.from(Buffer.from('video')),
      mimeType: 'video/mp4',
    });
    expect(uploaded.id).toBe('vid-up');
    await yt.deleteTokens('u1');
    expect(await yt.getTokens('u1')).toBeNull();

    // integrations/Core.ts
    expect(await SendEmail({ to: 'a@b.c', subject: 'Oi', body: 'Corpo' })).toBe(true);
    const upRes = await UploadFile({ name: 'test.png' } as File);
    expect(upRes).toEqual({ success: true, url: '/uploads/test.png' });

    // firebaseClient.ts DI helpers
    const fakeCred = {
      user: {
        uid: 'fb-1',
        email: 'maria@recanto.org',
        displayName: 'Maria',
        photoURL: 'https://img/m.png',
      },
    } as never;
    let signedOut = 0;
    const gUser = await loginWithGoogle({ signInWithPopupFn: async () => fakeCred });
    const fUser = await loginWithFacebook({ signInWithPopupFn: async () => fakeCred });
    const tUser = await loginWithTwitter({ signInWithPopupFn: async () => fakeCred });
    await logout({
      signOutFn: async () => {
        signedOut++;
      },
    });
    expect(gUser).toEqual({
      uid: 'fb-1',
      email: 'maria@recanto.org',
      name: 'Maria',
      photo: 'https://img/m.png',
    });
    expect(fUser.uid).toBe('fb-1');
    expect(tUser.uid).toBe('fb-1');
    expect(signedOut).toBe(1);
  });
});
