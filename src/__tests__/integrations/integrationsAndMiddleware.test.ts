/**
 * @jest-environment node
 */
import type { NextRequest } from 'next/server';
import { config as middlewareConfig, middleware } from '@/middleware';
import { classifyMiddlewareRoute } from '@/middleware.core';
import { SendEmail, UploadFile } from '@/integrations/Core';
import { decodeState, encodeState } from '@/integrations/google/oauthState';
import {
  GoogleCalendarServiceCore,
  cleanEnvVar,
  extractGoogleError,
  resolveGoogleCallbackUri,
  type CalendarApiAdapter,
  type CalendarFirestoreAdapter,
  type CalendarOAuthClientAdapter,
} from '@/integrations/google-calendar/GoogleCalendarService.core';
import {
  GoogleYouTubeServiceCore,
  parseIso8601Duration,
  type YouTubeApiAdapter,
  type YouTubeOAuthClientAdapter,
  type YouTubeTokenStore,
  type YouTubeTokens,
} from '@/integrations/google-youtube/GoogleYouTubeService.core';
import type { Event } from '@/types/firebase-entities';
import type {
  GoogleCalendarConfig,
  GoogleCalendarEvent,
  GoogleCalendarTokens,
} from '@/types/google-calendar';

describe('middleware & middleware.core', () => {
  it('classifies static, auth, app and public routes and passes NextResponse.next()', () => {
    expect(classifyMiddlewareRoute('/_next/static/chunk.js')).toBe('static');
    expect(classifyMiddlewareRoute('/api/env/health')).toBe('static');
    expect(classifyMiddlewareRoute('/favicon.ico')).toBe('static');
    expect(classifyMiddlewareRoute('/app/login')).toBe('auth');
    expect(classifyMiddlewareRoute('/app/register')).toBe('auth');
    expect(classifyMiddlewareRoute('/app/dashboard')).toBe('app');
    expect(classifyMiddlewareRoute('/sobre')).toBe('public');

    for (const pathname of ['/_next/a', '/app/login', '/app/dashboard', '/']) {
      const res = middleware({ nextUrl: { pathname } } as NextRequest);
      expect(res.headers.get('x-middleware-next')).toBe('1');
    }
    expect(middlewareConfig.matcher).toHaveLength(1);
  });
});

describe('integrations/Core & oauthState', () => {
  it('handles SendEmail, UploadFile and OAuth state encoding/decoding', async () => {
    expect(await SendEmail({ to: 'a@b.com', subject: 'Hi', body: 'Body' })).toBe(true);
    const up = await UploadFile({ name: 'test.pdf' } as File);
    expect(up).toEqual({ success: true, url: '/uploads/test.pdf' });

    const encoded = encodeState({
      integration: 'youtube',
      uid: 'u1',
      returnTo: '/app/dashboard/admin/formation',
    });
    expect(decodeState(encoded)).toEqual({
      integration: 'youtube',
      uid: 'u1',
      returnTo: '/app/dashboard/admin/formation',
    });
    expect(decodeState('invalid-base64')).toBeNull();
    expect(decodeState(Buffer.from('{"uid":"u1"}').toString('base64url'))).toBeNull();
  });
});

describe('GoogleCalendarService.core', () => {
  const tokens: GoogleCalendarTokens = {
    access_token: 'acc',
    refresh_token: 'ref',
    scope: 'calendar',
    token_type: 'Bearer',
    expiry_date: 2_000_000_000_000,
  };

  function makeHarness() {
    let listError: unknown = null;
    const savedConfigs = new Map<string, GoogleCalendarConfig>();
    const eventUpdates: Array<{ id: string; data: Record<string, unknown> }> = [];
    const addedEvents: Array<Record<string, unknown>> = [];
    const syncedEvents: Array<
      Partial<Event> & { id: string; google_calendar_id?: string; updated_at?: string }
    > = [
      {
        id: 'ev-local',
        google_calendar_id: 'g-old',
        updated_at: '2026-01-01T00:00:00.000Z',
        target_audience: ['admin'],
      },
    ];
    let gEvents: GoogleCalendarEvent[] = [
      {
        id: 'g-old',
        summary: 'Missa Atualizada',
        start: { dateTime: '2026-06-01T18:00:00Z' },
        end: { dateTime: '2026-06-01T19:00:00Z' },
        updated: '2026-05-01T00:00:00.000Z',
      },
      {
        id: 'g-new',
        summary: 'Retiro',
        location: 'Sede',
        start: { date: '2026-06-10' },
        end: { date: '2026-06-10' },
        extendedProperties: { private: { eventType: 'formacao', isPublic: 'true' } },
      },
    ];
    const calendarsList = [
      { id: 'cal-1', summary: 'Recanto do Amor Misericordioso', primary: true },
    ];

    const oauth: CalendarOAuthClientAdapter = {
      generateAuthUrl: (opts) => `https://accounts.google.com/auth?state=${opts.state}`,
      getToken: async () => ({ tokens }),
      setCredentials: () => {},
      refreshAccessToken: async () => ({ credentials: { ...tokens, access_token: 'refreshed' } }),
    };

    const calendarApi: CalendarApiAdapter = {
      listCalendars: async () => {
        if (listError) throw listError;
        return { data: { items: calendarsList } };
      },
      insertCalendar: async () => ({ data: { id: 'cal-new' } }),
      listEvents: async () => ({ data: { items: gEvents } }),
      insertEvent: async () => ({ data: { id: 'g-created' } }),
      updateEvent: async () => {},
      deleteEvent: async () => {},
      watchEvents: async ({ requestBody }) => ({
        data: { id: requestBody.id, resourceId: 'res-1', expiration: '1799999999' },
      }),
      stopChannel: async () => {},
    };

    const firestoreAdapter: CalendarFirestoreAdapter = {
      saveConfig: async (uid, cfg) => {
        savedConfigs.set(uid, { ...(savedConfigs.get(uid) ?? {}), ...cfg } as GoogleCalendarConfig);
      },
      deleteConfig: async (uid) => {
        savedConfigs.delete(uid);
      },
      getConfig: async (uid) => savedConfigs.get(uid) ?? null,
      listSyncedEvents: async () => syncedEvents,
      updateEventDoc: async (id, data) => {
        eventUpdates.push({ id, data });
      },
      addEventDoc: async (data) => {
        addedEvents.push(data);
        return { id: `fs-${addedEvents.length}` };
      },
    };

    const core = new GoogleCalendarServiceCore(
      oauth,
      calendarApi,
      async () => firestoreAdapter,
      () => 'https://recanto.example',
      () => new Date('2026-05-01T12:00:00.000Z'),
    );

    return {
      core,
      savedConfigs,
      eventUpdates,
      addedEvents,
      setListError: (err: unknown) => {
        listError = err;
      },
      setGoogleEvents: (items: GoogleCalendarEvent[]) => {
        gEvents = items;
      },
    };
  }

  it('resolves env callback URI, errors and OAuth URL', () => {
    expect(cleanEnvVar(' abc\r\n ')).toBe('abc');
    expect(resolveGoogleCallbackUri({ GOOGLE_OAUTH_CALLBACK_URL: 'https://cb.example' })).toBe(
      'https://cb.example',
    );
    expect(resolveGoogleCallbackUri({ NEXT_PUBLIC_APP_URL: 'https://app.example/' })).toBe(
      'https://app.example/api/google/callback',
    );
    expect(resolveGoogleCallbackUri({})).toBe('http://localhost:3000/api/google/callback');
    expect(extractGoogleError({ code: 403, message: 'Forbidden' }).code).toBe(403);
    expect(extractGoogleError('raw').message).toBe('raw');
  });

  it('runs calendar CRUD, sync, webhooks and error translations', async () => {
    const h = makeHarness();

    expect(h.core.getAuthUrl('u1')).toContain('accounts.google.com');
    expect((await h.core.getTokensFromCode('code')).access_token).toBe('acc');
    expect((await h.core.refreshAccessToken('ref')).access_token).toBe('refreshed');

    expect((await h.core.listCalendars(tokens))[0].id).toBe('cal-1');
    h.setListError({ code: 401, message: 'invalid_grant' });
    await expect(h.core.listCalendars(tokens)).rejects.toThrow('Token expirado');
    h.setListError({ code: 403 });
    await expect(h.core.listCalendars(tokens)).rejects.toThrow('Sem permissão');
    h.setListError({ code: 'ENOTFOUND' });
    await expect(h.core.listCalendars(tokens)).rejects.toThrow('Erro de conexão');
    h.setListError({ message: 'other' });
    await expect(h.core.listCalendars(tokens)).rejects.toThrow('Erro ao listar calendários');
    h.setListError(null);

    expect(await h.core.createCustomCalendar(tokens, 'Eventos')).toBe('cal-new');
    expect(await h.core.createRecantoCalendar(tokens)).toBe('cal-1');

    const cfg: GoogleCalendarConfig = {
      userId: 'u1',
      calendarId: 'cal-1',
      tokens,
      syncEnabled: true,
    };
    await h.core.saveConfig('u1', cfg);
    expect((await h.core.getConfig('u1'))?.calendarId).toBe('cal-1');

    const syncRes = await h.core.syncFromGoogleCalendar('u1');
    expect(syncRes).toEqual({
      success: true,
      eventsAdded: 1,
      eventsUpdated: 1,
      eventsDeleted: 0,
      errors: [],
    });
    expect(h.eventUpdates[0].id).toBe('ev-local');
    expect(h.addedEvents[0].is_public).toBe(true);

    const sampleEvt: Event = {
      id: 'e1',
      title: 'Grupo',
      description: 'Desc',
      type: 'oracao',
      start: '2026-06-01T18:00:00Z',
      end: '2026-06-01T19:00:00Z',
      location: 'Salao',
      target_audience: ['admin'],
      is_public: true,
      created_by: 'u1',
      created_at: '2026-01-01T00:00:00Z',
    };
    expect(await h.core.createEventInGoogle(sampleEvt, cfg)).toBe('g-created');
    await expect(h.core.updateEventInGoogle(sampleEvt, cfg)).rejects.toThrow(
      'Event does not have google_calendar_id',
    );
    await h.core.updateEventInGoogle({ ...sampleEvt, google_calendar_id: 'g1' }, cfg);
    await h.core.deleteEventFromGoogle('g1', cfg);

    const hook = await h.core.setupWebhook('u1', 'cal-1', tokens);
    expect(hook.resourceId).toBe('res-1');
    expect(hook.expiration).toBe(1799999999);
    await h.core.stopWebhook(hook.channelId, hook.resourceId);

    await h.core.deleteConfig('u1');
    expect(await h.core.getConfig('u1')).toBeNull();
    const disabledSync = await h.core.syncFromGoogleCalendar('u1');
    expect(disabledSync.success).toBe(false);
  });
});

describe('GoogleYouTubeService.core', () => {
  it('parses ISO 8601 durations correctly', () => {
    expect(parseIso8601Duration('PT1H2M30S')).toBe(3750);
    expect(parseIso8601Duration('PT5M')).toBe(300);
    expect(parseIso8601Duration('invalid')).toBe(0);
  });

  it('handles OAuth refresh, listing embeddable videos, resumable upload and video upload', async () => {
    const tokenDb = new Map<string, YouTubeTokens>();
    const oauth: YouTubeOAuthClientAdapter = {
      generateAuthUrl: (opts) => `https://yt.auth/${opts.state}`,
      getToken: async () => ({ tokens: { access_token: 'yt-acc', refresh_token: 'yt-ref' } }),
      setCredentials: () => {},
      refreshAccessToken: async () => ({
        credentials: { access_token: 'yt-refreshed', expiry_date: 9_999_999_999_999 },
      }),
    };

    const ytApi: YouTubeApiAdapter = {
      getUploadsPlaylistId: async () => 'PL-uploads',
      listPlaylistVideoIds: async () => ['v1', 'v2'],
      listVideosByIds: async () => [
        {
          id: 'v1',
          snippet: {
            title: 'Publica',
            description: 'D',
            thumbnails: { medium: { url: 'https://t/1.jpg' } },
          },
          contentDetails: { duration: 'PT3M10S' },
          status: { privacyStatus: 'public' },
        },
        {
          id: 'v2',
          snippet: { title: 'Privada' },
          contentDetails: { duration: 'PT1M' },
          status: { privacyStatus: 'private' },
        },
      ],
      insertVideo: async ({ snippet, status }) => ({
        id: 'yt-up-1',
        snippet: { title: snippet.title, description: snippet.description },
        contentDetails: { duration: 'PT2M' },
        status: { privacyStatus: status.privacyStatus },
      }),
    };

    const tokenStore: YouTubeTokenStore = {
      saveTokens: async (uid, t) => {
        tokenDb.set(uid, t);
      },
      getTokens: async (uid) => tokenDb.get(uid) ?? null,
      deleteTokens: async (uid) => {
        tokenDb.delete(uid);
      },
    };

    const core = new GoogleYouTubeServiceCore(
      oauth,
      () => ytApi,
      async () => tokenStore,
      async () =>
        ({
          ok: true,
          headers: new Headers({ location: 'https://upload.youtube.com/session-1' }),
          text: async () => '',
        }) as unknown as Response,
      () => 1_000_000,
    );

    expect(core.getAuthUrl('u1', '/formacao')).toContain('https://yt.auth/');
    expect((await core.getTokensFromCode('c1')).access_token).toBe('yt-acc');

    await expect(core.listMyVideos('u1')).rejects.toThrow('YouTube não conectado');

    // Save expired token with refresh_token to trigger auto-refresh
    await core.saveTokens('u1', {
      access_token: 'expired',
      refresh_token: 'ref-1',
      expiry_date: 1_010_000,
    });

    const videos = await core.listMyVideos('u1');
    expect(videos).toHaveLength(1);
    expect(videos[0]).toMatchObject({ id: 'v1', durationSeconds: 190 });
    expect((await core.getTokens('u1'))?.access_token).toBe('yt-refreshed');

    const meta = await core.getVideoMetadata('u1', 'v1');
    expect(meta?.title).toBe('Publica');

    const uploadUrl = await core.createResumableSession('u1', {
      title: 'Aula 1',
      fileSize: 1024,
      mimeType: 'video/mp4',
    });
    expect(uploadUrl).toBe('https://upload.youtube.com/session-1');

    const uploaded = await core.uploadVideo('u1', {
      body: Buffer.from('video'),
      mimeType: 'video/mp4',
      title: 'Aula 2',
    });
    expect(uploaded.id).toBe('yt-up-1');
    expect(uploaded.embedUrl).toBe('https://www.youtube.com/embed/yt-up-1');

    await core.deleteTokens('u1');
    expect(await core.getTokens('u1')).toBeNull();
  });
});
