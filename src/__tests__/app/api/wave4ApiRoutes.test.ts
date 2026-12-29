/**
 * @jest-environment node
 */
import { GET as handleAdminDebugEnvGet } from '@/app/api/admin/debug-env/route';
import { GET as handleDebugEnvGet } from '@/app/api/debug-env/route';
import {
  formatAnimationName,
  handleAnimationProxyGet,
  handleAnimationUploadPost,
  handleAnimationsDelete,
  handleAnimationsListGet,
} from '@/app/api/animations/animationsRoutes.core';
import {
  handleCalendarAuthGet,
  handleCalendarAutoSyncPost,
  handleCalendarCallbackGet,
  handleCalendarConfigurePost,
  handleCalendarDisconnectPost,
  handleCalendarExportPost,
  handleCalendarListGet,
  handleCalendarListPost,
  handleCalendarStatusGet,
  handleCalendarSyncPost,
  handleCalendarWebhookPost,
  type CalendarRoutesService,
} from '@/app/api/calendar/calendarRoutes.core';
import {
  handleGmailAuthGet,
  handleGmailCallbackGet,
  handleGmailStatusDelete,
  handleGmailStatusGet,
  handleGoogleCallbackGet,
} from '@/app/api/google/googleOAuthRoutes.core';
import {
  handleYouTubeAuthGet,
  handleYouTubeDisconnectPost,
  handleYouTubeMetadataGet,
  handleYouTubeStatusGet,
  handleYouTubeUploadSessionPost,
  handleYouTubeVideosGet,
} from '@/app/api/youtube/youtubeRoutes.core';
import { encodeState } from '@/integrations/google/oauthState';
import type { Event } from '@/types/firebase-entities';
import type { GoogleCalendarConfig, GoogleCalendarTokens } from '@/types/google-calendar';

describe('Wave 4 API Routes (*.core + debug-env)', () => {
  it('debug-env returns sanitized env flags', async () => {
    const res = await handleDebugEnvGet();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { HAS_KEY: boolean };
    expect(typeof body.HAS_KEY).toBe('boolean');

    const adminRes = await handleAdminDebugEnvGet();
    expect(adminRes.status).toBe(200);
    const adminBody = (await adminRes.json()) as { status: string };
    expect(adminBody.status).toBe('Diagnostics');
  });

  it('animations routes list, deduplicate, proxy, validate lottie upload and delete', async () => {
    expect(formatAnimationName('1738-heart_pulse.json')).toBe('Heart Pulse');

    const listRes = await handleAnimationsListGet({
      readLocalFiles: async () => ['1738-heart.json', 'heart.json', 'readme.txt'],
      listR2Files: async () => [
        'https://cdn.test/cms/animations/999-heart.json',
        'https://cdn.test/cms/animations/200-prayer_hand.json',
      ],
    });
    const listBody = (await listRes.json()) as Array<{ id: string; file: string | null }>;
    expect(listBody.map((i) => i.id)).toEqual([
      'none',
      'heart.json',
      'https://cdn.test/cms/animations/200-prayer_hand.json',
    ]);

    expect(
      (
        await handleAnimationsDelete(new Request('http://localhost'), {
          deleteR2File: async () => {},
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await handleAnimationsDelete(
          new Request('http://localhost?url=https://cdn.test/other/a.json'),
          { deleteR2File: async () => {} },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await handleAnimationsDelete(
          new Request('http://localhost?url=https://cdn.test/cms/animations/a.json'),
          { deleteR2File: async () => {} },
        )
      ).status,
    ).toBe(200);

    expect(
      (
        await handleAnimationProxyGet(new Request('http://localhost'), {
          readLocalFile: async () => null,
          fetchRemote: async () => ({ ok: true, statusText: 'OK', json: async () => ({}) }),
        })
      ).status,
    ).toBe(400);
    const localProxy = await handleAnimationProxyGet(
      new Request('http://localhost?url=https://cdn.test/a.json'),
      {
        readLocalFile: async () => '{"v":"5.0"}',
        fetchRemote: async () => ({ ok: false, statusText: 'Err', json: async () => ({}) }),
      },
    );
    expect(localProxy.headers.get('X-Proxy-Source')).toBe('local');
    const remoteProxy = await handleAnimationProxyGet(
      new Request('http://localhost?url=https://cdn.test/b.json'),
      {
        readLocalFile: async () => null,
        fetchRemote: async () => ({ ok: true, statusText: 'OK', json: async () => ({ v: '5' }) }),
      },
    );
    expect((await remoteProxy.json()).v).toBe('5');

    const badFd = new FormData();
    badFd.set('file', new File(['{}'], 'anim.txt', { type: 'text/plain' }));
    expect(
      (
        await handleAnimationUploadPost(
          new Request('http://localhost', { method: 'POST', body: badFd }),
          { uploadFile: async () => '' },
        )
      ).status,
    ).toBe(400);

    const invalidLottieFd = new FormData();
    invalidLottieFd.set('file', new File(['{"v":"5"}'], 'anim.json', { type: 'application/json' }));
    expect(
      (
        await handleAnimationUploadPost(
          new Request('http://localhost', { method: 'POST', body: invalidLottieFd }),
          { uploadFile: async () => '' },
        )
      ).status,
    ).toBe(400);

    const goodFd = new FormData();
    goodFd.set(
      'file',
      new File(['{"v":"5","layers":[]}'], 'anim.json', { type: 'application/json' }),
    );
    const okUp = await handleAnimationUploadPost(
      new Request('http://localhost', { method: 'POST', body: goodFd }),
      { uploadFile: async () => 'https://cdn.test/cms/animations/ok.json' },
    );
    expect(okUp.status).toBe(200);
    expect((await okUp.json()).filename).toBe('https://cdn.test/cms/animations/ok.json');
  });

  it('google OAuth & gmail status routes handle auth, callbacks, token refresh and disconnects', async () => {
    const noSess = await handleGmailAuthGet('http://localhost/api/gmail/auth', {
      verifySession: async () => null,
      clientId: 'cid',
      callbackUri: 'http://localhost/api/google/callback',
    });
    expect(noSess.headers.get('location')).toContain('/app/login');

    const authOk = await handleGmailAuthGet('http://localhost/api/gmail/auth?return_to=/admin', {
      verifySession: async () => ({ uid: 'u1' }),
      clientId: 'cid',
      callbackUri: 'http://localhost/api/google/callback',
    });
    expect(authOk.headers.get('location')).toContain('accounts.google.com');

    expect(
      (
        await handleGmailCallbackGet('http://localhost/api/gmail/callback', {
          appUrl: 'http://localhost',
          saveTokens: async () => {},
        })
      ).status,
    ).toBe(400);

    const savedGmail: Array<{ access_token: string }> = [];
    const cbOk = await handleGmailCallbackGet('http://localhost/api/gmail/callback?code=c1', {
      appUrl: 'http://localhost',
      clientId: 'cid',
      clientSecret: 'sec',
      fetchFn: async () =>
        ({
          ok: true,
          json: async () => ({ access_token: 'gtok', refresh_token: 'gref', expires_in: 3600 }),
        }) as unknown as Response,
      saveTokens: async (d) => {
        savedGmail.push(d);
      },
      nowMs: () => 1_000_000,
    });
    expect(cbOk.headers.get('location')).toContain('gmail_connected=true');
    expect(savedGmail[0].access_token).toBe('gtok');

    let stored: { access_token?: string; refresh_token?: string; expires_at: string } | null = {
      access_token: 'old',
      refresh_token: 'ref',
      expires_at: new Date(500_000).toISOString(),
    };
    const refreshedStatus = await handleGmailStatusGet({
      store: {
        get: async () => stored,
        set: async (d) => {
          stored = d;
        },
      },
      clientId: 'cid',
      clientSecret: 'sec',
      fetchFn: async () =>
        ({
          ok: true,
          json: async () => ({ access_token: 'new-acc', expires_in: 3600 }),
        }) as unknown as Response,
      nowMs: () => 1_000_000,
    });
    expect((await refreshedStatus.json()).connected).toBe(true);
    expect(stored?.access_token).toBe('new-acc');

    expect(
      (await (await handleGmailStatusDelete({ delete: async () => {} })).json()).connected,
    ).toBe(false);

    // Unified /api/google/callback for youtube, calendar and gmail
    const ytState = encodeState({ integration: 'youtube', uid: 'u1', returnTo: '/formacao' });
    const calState = encodeState({ integration: 'calendar', uid: 'u1', returnTo: '/agenda' });
    const gState = encodeState({ integration: 'gmail', uid: 'u1', returnTo: '/admin' });

    const deps = {
      getYouTubeTokensFromCode: async () => ({ access_token: 'yt' }),
      saveYouTubeTokens: async () => {},
      getCalendarTokensFromCode: async () => ({ access_token: 'cal' }),
      saveCalendarConfig: async () => {},
      saveGmailTokens: async () => {},
      clientId: 'cid',
      clientSecret: 'sec',
      fetchFn: async () =>
        ({
          ok: true,
          json: async () => ({ access_token: 'gm', expires_in: 3600 }),
        }) as unknown as Response,
    };

    expect(
      (
        await handleGoogleCallbackGet(
          `http://localhost/api/google/callback?code=c&state=${ytState}`,
          deps,
        )
      ).headers.get('location'),
    ).toContain('youtube_connected=1');
    expect(
      (
        await handleGoogleCallbackGet(
          `http://localhost/api/google/callback?code=c&state=${calState}`,
          deps,
        )
      ).headers.get('location'),
    ).toContain('calendar_connected=1');
    expect(
      (
        await handleGoogleCallbackGet(
          `http://localhost/api/google/callback?code=c&state=${gState}`,
          deps,
        )
      ).headers.get('location'),
    ).toContain('gmail_connected=1');
    expect(
      (
        await handleGoogleCallbackGet(
          'http://localhost/api/google/callback?error=access_denied',
          deps,
        )
      ).headers.get('location'),
    ).toContain('oauth_error=access_denied');
  });

  it('youtube routes enforce auth, validate input and return metadata/sessions/videos', async () => {
    const authed = async () => ({ uid: 'u1' });
    const anon = async () => null;

    expect(
      (await handleYouTubeDisconnectPost({ verifySession: anon, deleteTokens: async () => {} }))
        .status,
    ).toBe(401);
    expect(
      (await handleYouTubeDisconnectPost({ verifySession: authed, deleteTokens: async () => {} }))
        .status,
    ).toBe(200);

    expect(
      (
        await handleYouTubeAuthGet('http://localhost/api/youtube/auth', {
          verifySession: authed,
          getAuthUrl: () => 'https://yt/auth',
        })
      ).headers.get('location'),
    ).toBe('https://yt/auth');

    expect(
      (
        await handleYouTubeStatusGet({
          verifySession: authed,
          getTokens: async () => ({ refresh_token: 'r', expiry_date: 123 }),
        })
      ).json(),
    ).resolves.toEqual({ connected: true, expires_at: 123 });

    expect(
      (
        await handleYouTubeMetadataGet('http://localhost/api/youtube/metadata', {
          verifySession: authed,
          getVideoMetadata: async () => null,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await handleYouTubeMetadataGet('http://localhost/api/youtube/metadata?id=missing', {
          verifySession: authed,
          getVideoMetadata: async () => null,
        })
      ).status,
    ).toBe(404);
    expect(
      (
        await handleYouTubeMetadataGet('http://localhost/api/youtube/metadata?id=v1', {
          verifySession: authed,
          getVideoMetadata: async () => ({
            id: 'v1',
            title: 'Video',
            durationSeconds: 60,
            privacyStatus: 'unlisted',
          }),
        })
      ).status,
    ).toBe(200);

    expect(
      (
        await handleYouTubeUploadSessionPost(
          new Request('http://localhost', {
            method: 'POST',
            body: JSON.stringify({ title: '', mimeType: 'video/mp4', fileSize: 10 }),
          }),
          { verifySession: authed, createResumableSession: async () => '' },
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handleYouTubeUploadSessionPost(
          new Request('http://localhost', {
            method: 'POST',
            body: JSON.stringify({ title: 'Aula', mimeType: 'image/png', fileSize: 10 }),
          }),
          { verifySession: authed, createResumableSession: async () => '' },
        )
      ).status,
    ).toBe(400);
    const sesRes = await handleYouTubeUploadSessionPost(
      new Request('http://localhost', {
        method: 'POST',
        body: JSON.stringify({ title: 'Aula', mimeType: 'video/mp4', fileSize: 10 }),
      }),
      { verifySession: authed, createResumableSession: async () => 'https://up.yt/1' },
    );
    expect((await sesRes.json()).uploadUrl).toBe('https://up.yt/1');

    const vidsRes = await handleYouTubeVideosGet('http://localhost/api/youtube/videos?max=5', {
      verifySession: authed,
      listMyVideos: async () => [],
    });
    expect(vidsRes.status).toBe(200);
  });

  it('calendar routes cover auth, auto-sync, configure, list, export, sync and webhook', async () => {
    const tokens: GoogleCalendarTokens = {
      access_token: 'a',
      refresh_token: 'r',
      scope: 'cal',
      token_type: 'Bearer',
      expiry_date: 2_000_000_000_000,
    };
    const cfg: GoogleCalendarConfig = {
      userId: 'u1',
      calendarId: 'cal-1',
      tokens,
      syncEnabled: true,
      webhookChannelId: 'ch-1',
      webhookResourceId: 'res-1',
    };

    const service: CalendarRoutesService = {
      getAuthUrl: () => 'https://cal/auth',
      getTokensFromCode: async () => tokens,
      saveConfig: async () => {},
      getConfig: async () => cfg,
      deleteConfig: async () => {},
      refreshAccessToken: async () => tokens,
      listCalendars: async () => [{ id: 'cal-1', summary: 'Recanto', primary: true }],
      createCustomCalendar: async () => 'cal-custom',
      createRecantoCalendar: async () => 'cal-recanto',
      setupWebhook: async () => ({ channelId: 'ch', resourceId: 'res', expiration: 999 }),
      stopWebhook: async () => {},
      syncFromGoogleCalendar: async () => ({
        success: true,
        eventsAdded: 1,
        eventsUpdated: 0,
        eventsDeleted: 0,
        errors: [],
      }),
      createEventInGoogle: async () => 'g-new',
      updateEventInGoogle: async () => {},
    };

    const adminSession = async () => ({ uid: 'u1', email: 'a@b.com', role: 'admin' });
    const memberSession = async () => ({ uid: 'u2', email: 'm@b.com', role: 'missionario' });

    expect(
      (
        await handleCalendarAuthGet('http://localhost/api/calendar/auth', {
          verifySession: adminSession,
          getAuthUrl: service.getAuthUrl,
        })
      ).headers.get('location'),
    ).toBe('https://cal/auth');

    expect(
      (
        await handleCalendarAutoSyncPost(
          new Request('http://localhost', { method: 'POST', body: '{"action":"start"}' }),
          { verifySession: memberSession, startAutoSync: () => {}, stopAutoSync: () => {} },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await handleCalendarAutoSyncPost(
          new Request('http://localhost', { method: 'POST', body: '{"action":"start"}' }),
          { verifySession: adminSession, startAutoSync: () => {}, stopAutoSync: () => {} },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await handleCalendarAutoSyncPost(
          new Request('http://localhost', { method: 'POST', body: '{"action":"bad"}' }),
          { verifySession: adminSession, startAutoSync: () => {}, stopAutoSync: () => {} },
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await handleCalendarCallbackGet('http://localhost/api/calendar/callback?state=u1&code=c1', {
          getUser: async () => ({ exists: true, email: 'a@b.com' }),
          getTokensFromCode: service.getTokensFromCode,
          saveConfig: service.saveConfig,
        })
      ).headers.get('location'),
    ).toContain('step=select_calendar');

    const confRes = await handleCalendarConfigurePost(
      new Request('http://localhost', {
        method: 'POST',
        body: JSON.stringify({ customCalendarName: 'Comunidade' }),
      }),
      { verifySession: adminSession, service },
    );
    expect((await confRes.json()).calendarId).toBe('cal-custom');

    expect((await handleCalendarListGet({ verifySession: adminSession, service })).status).toBe(
      200,
    );
    expect(
      (
        await handleCalendarListPost(
          new Request('http://localhost', { method: 'POST', body: '{"calendarName":"Meu"}' }),
          { verifySession: adminSession, service },
        )
      ).status,
    ).toBe(200);
    expect(
      (await handleCalendarStatusGet({ verifySession: adminSession, getConfig: service.getConfig }))
        .status,
    ).toBe(200);
    expect(
      (
        await handleCalendarSyncPost({
          verifySession: adminSession,
          syncFromGoogleCalendar: service.syncFromGoogleCalendar,
        })
      ).status,
    ).toBe(200);
    expect(
      (await handleCalendarDisconnectPost({ verifySession: adminSession, service })).status,
    ).toBe(200);

    const sampleEvent: Event = {
      id: 'ev1',
      title: 'Vigilia',
      description: 'Desc',
      type: 'oracao',
      start: '2026-07-01T20:00:00Z',
      end: '2026-07-01T22:00:00Z',
      target_audience: ['admin'],
      is_public: true,
      created_by: 'u1',
      created_at: '2026-01-01T00:00:00Z',
    };
    const syncedUpdates: string[] = [];
    const expRes = await handleCalendarExportPost({
      verifySession: adminSession,
      getConfig: service.getConfig,
      listFutureEvents: async () => [sampleEvent],
      createEventInGoogle: service.createEventInGoogle,
      updateEventInGoogle: service.updateEventInGoogle,
      updateEventSyncFields: async (id) => {
        syncedUpdates.push(id);
      },
    });
    expect((await expRes.json()).stats.created).toBe(1);
    expect(syncedUpdates).toEqual(['ev1']);

    expect(
      (
        await handleCalendarWebhookPost(new Request('http://localhost', { method: 'POST' }), {
          findUserIdByChannel: async () => null,
          syncFromGoogleCalendar: async () => {},
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await handleCalendarWebhookPost(
          new Request('http://localhost', {
            method: 'POST',
            headers: {
              'x-goog-channel-id': 'c1',
              'x-goog-resource-id': 'r1',
              'x-goog-resource-state': 'exists',
            },
          }),
          {
            findUserIdByChannel: async () => 'u1',
            syncFromGoogleCalendar: async () => {},
          },
        )
      ).status,
    ).toBe(200);
  });
});
