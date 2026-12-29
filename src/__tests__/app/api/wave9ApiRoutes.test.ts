/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import { PDFDocument } from 'pdf-lib';
import {
  handleLoginPost,
  handleLogoutPost,
  handleSessionGet,
} from '@/app/api/auth/authRoutes.core';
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
  buildLibraryDownloadDeps,
  handleLibraryEpubGet,
  handleLibraryPdfGet,
  type TypstPdfCompiler,
} from '@/app/api/library/libraryDownload.core';
import {
  handleAnimationProxyGet,
  handleAnimationsDelete,
  handleAnimationsListGet,
  handleAnimationUploadPost,
} from '@/app/api/animations/animationsRoutes.core';
import {
  handleYouTubeAuthGet,
  handleYouTubeDisconnectPost,
  handleYouTubeMetadataGet,
  handleYouTubeStatusGet,
  handleYouTubeUploadSessionPost,
  handleYouTubeVideosGet,
} from '@/app/api/youtube/youtubeRoutes.core';
import {
  handleEmailConfigGet,
  handleEmailConfigPut,
  handleSettingsGet,
  handleSettingsPost,
} from '@/app/api/admin/adminRoutes.core';
import {
  handleContactSubmitPost,
  handleStorySubmitPost,
  handleSubmissionsGet,
  handleSubmissionStatusPut,
} from '@/app/api/forms/formsRoutes.core';
import { encodeState } from '@/integrations/google/oauthState';
import type { Event } from '@/types/firebase-entities';
import type { Book, BookChapter } from '@/domain/library/types';
import type { GoogleCalendarConfig, GoogleCalendarTokens } from '@/types/google-calendar';

describe('Wave 9 — Remaining API Routes (*.core) Coverage', () => {
  it('authRoutes.core cobre login, logout e session', async () => {
    let savedCookie: string | null = null;
    const session = {
      set: async (t: string) => {
        savedCookie = t;
      },
      clear: async () => {
        savedCookie = null;
      },
      get: async () => savedCookie,
    };

    const badJson = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      body: '{invalid',
    });
    expect(
      (await handleLoginPost(badJson, { session, verifyIdToken: async () => ({}) })).status,
    ).toBe(400);

    const blankTok = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ token: '   ' }),
    });
    expect(
      (await handleLoginPost(blankTok, { session, verifyIdToken: async () => ({}) })).status,
    ).toBe(400);

    let revokedFlag: boolean | undefined;
    const validReq = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ token: 'tok-valid' }),
    });
    const okLogin = await handleLoginPost(validReq, {
      session,
      verifyIdToken: async (_t, rev) => {
        revokedFlag = rev;
        return { uid: 'u1' };
      },
      isProduction: true,
    });
    expect(okLogin.status).toBe(200);
    expect(revokedFlag).toBe(true);
    expect(savedCookie).toBe('tok-valid');

    const failVerify = await handleLoginPost(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ token: 'bad-tok' }),
      }),
      {
        session,
        verifyIdToken: async () => {
          throw new Error('expired');
        },
        isProduction: false,
      },
    );
    expect(failVerify.status).toBe(401);

    const sessOk = await handleSessionGet({ session, verifyIdToken: async () => ({ uid: 'u1' }) });
    expect((await sessOk.json()).authenticated).toBe(true);

    const sessErr = await handleSessionGet({
      session,
      verifyIdToken: async () => {
        throw new Error('invalid');
      },
    });
    expect(sessErr.status).toBe(401);

    expect((await handleLogoutPost({ session })).status).toBe(200);
    expect(
      (await handleSessionGet({ session, verifyIdToken: async () => ({ uid: 'u1' }) })).status,
    ).toBe(401);
  });

  it('calendarRoutes.core cobre branches de erro, refresh, update export e webhook', async () => {
    const tokens: GoogleCalendarTokens = {
      access_token: 'acc',
      refresh_token: 'ref',
      scope: 'cal',
      token_type: 'Bearer',
      expiry_date: 100,
    };
    const baseService: CalendarRoutesService = {
      getAuthUrl: (_u, ret) => `https://cal/auth?ret=${encodeURIComponent(ret ?? '')}`,
      getTokensFromCode: async () => tokens,
      saveConfig: async () => {},
      getConfig: async () => null,
      deleteConfig: async () => {},
      refreshAccessToken: async () => ({
        ...tokens,
        access_token: 'acc-new',
        expiry_date: 9_999_999_999_999,
      }),
      listCalendars: async () => [],
      createCustomCalendar: async () => 'cal-custom',
      createRecantoCalendar: async () => 'cal-recanto',
      setupWebhook: async () => {
        throw new Error('webhook off');
      },
      stopWebhook: async () => {
        throw new Error('stop fail');
      },
      syncFromGoogleCalendar: async () => ({
        success: false,
        eventsAdded: 0,
        eventsUpdated: 0,
        eventsDeleted: 0,
        errors: ['fail'],
      }),
      createEventInGoogle: async () => 'g-new',
      updateEventInGoogle: async () => {
        throw new Error('gcal update fail');
      },
    };

    const anon = async () => null;
    const admin = async () => ({ uid: 'u1', email: 'a@b.c', role: 'admin' });
    const member = async () => ({ uid: 'u2', email: 'm@b.c', role: 'recantiano' });

    expect(
      (
        await handleCalendarAuthGet('http://localhost/api/calendar/auth?return_to=/agenda', {
          verifySession: anon,
          getAuthUrl: baseService.getAuthUrl,
        })
      ).headers.get('location'),
    ).toContain('/app/login');
    expect(
      (
        await handleCalendarAuthGet('http://localhost/api/calendar/auth', {
          verifySession: async () => {
            throw new Error('boom');
          },
          getAuthUrl: baseService.getAuthUrl,
        })
      ).headers.get('location'),
    ).toContain('error=auth_failed');

    expect(
      (
        await handleCalendarAutoSyncPost(
          new Request('http://localhost', { method: 'POST', body: '{"action":"stop"}' }),
          { verifySession: admin, startAutoSync: () => {}, stopAutoSync: () => {} },
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await handleCalendarAutoSyncPost(
          new Request('http://localhost', { method: 'POST', body: '{bad' }),
          { verifySession: admin, startAutoSync: () => {}, stopAutoSync: () => {} },
        )
      ).status,
    ).toBe(500);

    expect(
      (
        await handleCalendarCallbackGet('http://localhost/api/calendar/callback', {
          getUser: async () => ({ exists: true, email: 'a@b.c' }),
          getTokensFromCode: baseService.getTokensFromCode,
          saveConfig: baseService.saveConfig,
        })
      ).headers.get('location'),
    ).toContain('invalid_state');
    expect(
      (
        await handleCalendarCallbackGet('http://localhost/api/calendar/callback?state=u1', {
          getUser: async () => ({ exists: true, email: 'a@b.c' }),
          getTokensFromCode: baseService.getTokensFromCode,
          saveConfig: baseService.saveConfig,
        })
      ).headers.get('location'),
    ).toContain('no_code');
    expect(
      (
        await handleCalendarCallbackGet('http://localhost/api/calendar/callback?state=u1&code=c', {
          getUser: async () => ({ exists: false }),
          getTokensFromCode: baseService.getTokensFromCode,
          saveConfig: baseService.saveConfig,
        })
      ).headers.get('location'),
    ).toContain('user_not_found');
    expect(
      (
        await handleCalendarCallbackGet('http://localhost/api/calendar/callback?state=u1&code=c', {
          getUser: async () => ({ exists: true }),
          getTokensFromCode: baseService.getTokensFromCode,
          saveConfig: baseService.saveConfig,
        })
      ).headers.get('location'),
    ).toContain('no_email');
    expect(
      (
        await handleCalendarCallbackGet('http://localhost/api/calendar/callback?state=u1&code=c', {
          getUser: async () => {
            throw new Error('db err');
          },
          getTokensFromCode: baseService.getTokensFromCode,
          saveConfig: baseService.saveConfig,
        })
      ).headers.get('location'),
    ).toContain('auth_failed');

    expect(
      (
        await handleCalendarConfigurePost(
          new Request('http://localhost', { method: 'POST', body: '{}' }),
          {
            verifySession: anon,
            service: baseService,
          },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await handleCalendarConfigurePost(
          new Request('http://localhost', { method: 'POST', body: '{}' }),
          {
            verifySession: admin,
            service: baseService,
          },
        )
      ).status,
    ).toBe(400);
    const recantoConf = await handleCalendarConfigurePost(
      new Request('http://localhost', { method: 'POST', body: '{}' }),
      {
        verifySession: admin,
        service: {
          ...baseService,
          getConfig: async () => ({
            userId: 'u1',
            calendarId: 'primary',
            tokens,
            syncEnabled: false,
          }),
        },
      },
    );
    expect((await recantoConf.json()).calendarId).toBe('cal-recanto');
    expect(
      (
        await handleCalendarConfigurePost(
          new Request('http://localhost', { method: 'POST', body: '{bad' }),
          {
            verifySession: admin,
            service: baseService,
          },
        )
      ).status,
    ).toBe(500);

    expect(
      (await handleCalendarDisconnectPost({ verifySession: anon, service: baseService })).status,
    ).toBe(401);
    expect(
      (
        await handleCalendarDisconnectPost({
          verifySession: admin,
          service: {
            ...baseService,
            getConfig: async () => ({
              userId: 'u1',
              calendarId: 'primary',
              tokens,
              syncEnabled: true,
              webhookChannelId: 'c1',
              webhookResourceId: 'r1',
            }),
          },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await handleCalendarDisconnectPost({
          verifySession: admin,
          service: {
            ...baseService,
            deleteConfig: async () => {
              throw new Error('del fail');
            },
          },
        })
      ).status,
    ).toBe(500);

    expect(
      (await handleCalendarListGet({ verifySession: anon, service: baseService })).status,
    ).toBe(401);
    expect(
      (await handleCalendarListGet({ verifySession: admin, service: baseService })).status,
    ).toBe(400);
    let savedRefreshed = false;
    expect(
      (
        await handleCalendarListGet({
          verifySession: admin,
          service: {
            ...baseService,
            getConfig: async () => ({
              userId: 'u1',
              calendarId: 'primary',
              tokens,
              syncEnabled: true,
            }),
            saveConfig: async () => {
              savedRefreshed = true;
            },
          },
          nowMs: () => 500,
        })
      ).status,
    ).toBe(200);
    expect(savedRefreshed).toBe(true);
    expect(
      (
        await handleCalendarListGet({
          verifySession: admin,
          service: {
            ...baseService,
            getConfig: async () => {
              throw new Error('list fail');
            },
          },
        })
      ).status,
    ).toBe(500);

    expect(
      (
        await handleCalendarListPost(
          new Request('http://localhost', { method: 'POST', body: '{}' }),
          {
            verifySession: anon,
            service: baseService,
          },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await handleCalendarListPost(
          new Request('http://localhost', { method: 'POST', body: '{"calendarName":"  "}' }),
          { verifySession: admin, service: baseService },
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handleCalendarListPost(
          new Request('http://localhost', { method: 'POST', body: '{"calendarName":"Novo"}' }),
          { verifySession: admin, service: baseService },
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await handleCalendarListPost(
          new Request('http://localhost', { method: 'POST', body: '{bad' }),
          { verifySession: admin, service: baseService },
        )
      ).status,
    ).toBe(500);

    expect(
      (await handleCalendarStatusGet({ verifySession: anon, getConfig: baseService.getConfig }))
        .status,
    ).toBe(401);
    expect(
      (
        await handleCalendarStatusGet({
          verifySession: admin,
          getConfig: async () => {
            throw new Error('status err');
          },
        })
      ).status,
    ).toBe(500);

    expect(
      (
        await handleCalendarSyncPost({
          verifySession: anon,
          syncFromGoogleCalendar: baseService.syncFromGoogleCalendar,
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await handleCalendarSyncPost({
          verifySession: admin,
          syncFromGoogleCalendar: baseService.syncFromGoogleCalendar,
        })
      ).status,
    ).toBe(500);
    expect(
      (
        await handleCalendarSyncPost({
          verifySession: admin,
          syncFromGoogleCalendar: async () => {
            throw new Error('crash');
          },
        })
      ).status,
    ).toBe(500);

    expect(
      (
        await handleCalendarWebhookPost(
          new Request('http://localhost', {
            method: 'POST',
            headers: {
              'x-goog-channel-id': 'c1',
              'x-goog-resource-id': 'r1',
              'x-goog-resource-state': 'sync',
            },
          }),
          { findUserIdByChannel: async () => null, syncFromGoogleCalendar: async () => {} },
        )
      ).status,
    ).toBe(200);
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
          { findUserIdByChannel: async () => null, syncFromGoogleCalendar: async () => {} },
        )
      ).status,
    ).toBe(404);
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
            syncFromGoogleCalendar: async () => {
              throw new Error('bg fail');
            },
          },
        )
      ).status,
    ).toBe(200);

    const cfgEnabled: GoogleCalendarConfig = {
      userId: 'u2',
      calendarId: 'c1',
      tokens,
      syncEnabled: true,
    };
    expect(
      (
        await handleCalendarExportPost({
          verifySession: anon,
          getConfig: async () => cfgEnabled,
          listFutureEvents: async () => [],
          createEventInGoogle: baseService.createEventInGoogle,
          updateEventInGoogle: baseService.updateEventInGoogle,
          updateEventSyncFields: async () => {},
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await handleCalendarExportPost({
          verifySession: admin,
          getConfig: async () => null,
          listFutureEvents: async () => [],
          createEventInGoogle: baseService.createEventInGoogle,
          updateEventInGoogle: baseService.updateEventInGoogle,
          updateEventSyncFields: async () => {},
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await handleCalendarExportPost({
          verifySession: admin,
          getConfig: async () => cfgEnabled,
          listFutureEvents: async () => [],
          createEventInGoogle: baseService.createEventInGoogle,
          updateEventInGoogle: baseService.updateEventInGoogle,
          updateEventSyncFields: async () => {},
        })
      ).json(),
    ).resolves.toMatchObject({ message: 'No events to export' });

    const baseEv: Event = {
      id: 'e1',
      title: 'Missa',
      description: '',
      type: 'celebracao',
      start: '2026-08-01T10:00:00Z',
      end: '2026-08-01T11:00:00Z',
      target_audience: ['admin'],
      is_public: false,
      created_by: 'u1',
      created_at: '',
    };
    const alreadyAndSkipped = await handleCalendarExportPost({
      verifySession: member,
      getConfig: async () => cfgEnabled,
      listFutureEvents: async () => [
        { ...baseEv, id: 'e-priv-new' },
        {
          ...baseEv,
          id: 'e-synced',
          google_calendar_id: 'g1',
          last_synced_at: '2026-05-01T00:00:00Z',
        },
        {
          ...baseEv,
          id: 'e-priv-mod',
          google_calendar_id: 'g2',
          last_synced_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-02-01T00:00:00Z',
        },
      ],
      createEventInGoogle: baseService.createEventInGoogle,
      updateEventInGoogle: baseService.updateEventInGoogle,
      updateEventSyncFields: async () => {},
    });
    expect((await alreadyAndSkipped.json()).message).toBe('No events to create or update');

    const failCreateAndUpdate = await handleCalendarExportPost({
      verifySession: admin,
      getConfig: async () => cfgEnabled,
      listFutureEvents: async () => [
        { ...baseEv, id: 'e-create-fail' },
        {
          ...baseEv,
          id: 'e-upd-fail',
          google_calendar_id: 'g3',
          last_synced_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-03-01T00:00:00Z',
        },
      ],
      createEventInGoogle: async () => {
        throw new Error('create fail');
      },
      updateEventInGoogle: baseService.updateEventInGoogle,
      updateEventSyncFields: async () => {},
    });
    expect((await failCreateAndUpdate.json()).stats.failed).toBe(2);
  });

  it('googleOAuthRoutes.core cobre branches de erro, refresh falho e integração inválida', async () => {
    expect(
      (
        await handleGmailAuthGet('http://localhost/api/gmail/auth', {
          verifySession: async () => ({ uid: 'u1' }),
          clientId: undefined,
          callbackUri: 'http://localhost/api/google/callback',
        })
      ).status,
    ).toBe(500);

    expect(
      (
        await handleGmailCallbackGet('http://localhost/api/gmail/callback?error=denied', {
          appUrl: 'http://localhost',
          saveTokens: async () => {},
        })
      ).headers.get('location'),
    ).toContain('error=gmail_auth_failed');

    expect(
      (
        await handleGmailCallbackGet('http://localhost/api/gmail/callback?code=c1', {
          appUrl: 'http://localhost',
          clientId: '',
          clientSecret: '',
          saveTokens: async () => {},
        })
      ).headers.get('location'),
    ).toContain('details=');

    expect(
      (
        await handleGmailCallbackGet('http://localhost/api/gmail/callback?code=c1', {
          appUrl: 'http://localhost',
          clientId: 'cid',
          clientSecret: 'sec',
          fetchFn: async () => ({ ok: false }) as Response,
          saveTokens: async () => {},
        })
      ).headers.get('location'),
    ).toContain('gmail_auth_failed');

    expect(
      (
        await (
          await handleGmailStatusGet({
            store: { get: async () => null, set: async () => {} },
          })
        ).json()
      ).connected,
    ).toBe(false);

    const expiredNoRefresh = await handleGmailStatusGet({
      store: {
        get: async () => ({ access_token: 'old', expires_at: new Date(1000).toISOString() }),
        set: async () => {},
      },
      nowMs: () => 5000,
    });
    expect(await expiredNoRefresh.json()).toMatchObject({ connected: false, needs_refresh: true });

    expect(
      (
        await handleGmailStatusGet({
          store: {
            get: async () => {
              throw new Error('store err');
            },
            set: async () => {},
          },
        })
      ).status,
    ).toBe(500);

    expect(
      (
        await handleGmailStatusDelete({
          delete: async () => {
            throw new Error('del fail');
          },
        })
      ).status,
    ).toBe(500);

    const baseDeps = {
      getYouTubeTokensFromCode: async () => ({}),
      saveYouTubeTokens: async () => {},
      getCalendarTokensFromCode: async () => ({}),
      saveCalendarConfig: async () => {},
      saveGmailTokens: async () => {},
      clientId: 'cid',
      clientSecret: 'sec',
      fetchFn: async () => ({ ok: false }) as Response,
    };

    expect(
      (await handleGoogleCallbackGet('http://localhost/api/google/callback', baseDeps)).headers.get(
        'location',
      ),
    ).toContain('oauth_error=invalid_state');

    const badIntState = Buffer.from(
      JSON.stringify({ integration: 'other', uid: 'u1', returnTo: '/app/dashboard' }),
    ).toString('base64url');
    expect(
      (
        await handleGoogleCallbackGet(
          `http://localhost/api/google/callback?code=c&state=${badIntState}`,
          baseDeps,
        )
      ).headers.get('location'),
    ).toContain('unsupported_integration');

    const gState = encodeState({ integration: 'gmail', uid: 'u1', returnTo: '/admin' });
    expect(
      (
        await handleGoogleCallbackGet(
          `http://localhost/api/google/callback?code=c&state=${gState}`,
          baseDeps,
        )
      ).headers.get('location'),
    ).toContain('oauth_error=auth_failed');
  });

  it('libraryDownload.core, animations, youtube, admin e forms cobrem branches finais', async () => {
    const validChunkDoc = await PDFDocument.create();
    validChunkDoc.addPage();
    const validChunkBytes = Buffer.from(await validChunkDoc.save());

    const book: Book = {
      id: 'b1',
      title: 'Livro Spoiler',
      author: 'Autor',
      language: 'pt',
      category_ids: [],
      tags: [],
      is_published: true,
      spoiler_mode: 'progressive',
      required_roles: [],
      age_rating: 'L',
      created_by: 'u1',
      created_at: '',
    };
    const chapters: BookChapter[] = [
      {
        id: 'c1',
        book_id: 'b1',
        order: 1,
        title: 'Cap 1',
        kind: 'chapter',
        blocks: [],
        created_at: '',
      },
      {
        id: 'c2',
        book_id: 'b1',
        order: 2,
        title: 'Cap 2',
        kind: 'chapter',
        blocks: [],
        created_at: '',
      },
      {
        id: 'c3',
        book_id: 'b1',
        order: 3,
        title: 'Cap 3',
        kind: 'chapter',
        blocks: [],
        created_at: '',
      },
    ];
    const compiler: TypstPdfCompiler = {
      generateWithMetadata: async (_b, [ch]) => ({
        buffer: validChunkBytes,
        tocEntries: [{ level: 1, title: ch.title, page: 1 }],
      }),
      generate: async () => validChunkBytes,
    };

    const pdfRes = await handleLibraryPdfGet(
      new NextRequest('http://localhost/api/library/b1/pdf'),
      'b1',
      {
        verifyRequest: async () => ({ uid: 'admin', role: 'admin', features: ['*'] }),
        userHasProgress: async () => true,
        getBook: async () => ({ ...book, spoiler_mode: 'open' }),
        userHasGrant: async () => true,
        listChapters: async () => chapters,
        fetchAssetBuffer: async () => undefined,
        loadPdfCompiler: async () => compiler,
      },
    );
    expect(pdfRes.status).toBe(200);

    const epubSpoilerRes = await handleLibraryEpubGet(
      new NextRequest('http://localhost/api/library/b1/epub'),
      'b1',
      {
        verifyRequest: async () => ({ uid: 'admin', role: 'admin', features: ['*'] }),
        userHasProgress: async () => true,
        getBook: async () => book,
        userHasGrant: async () => true,
        listChapters: async () => chapters,
        fetchAssetBuffer: async () => undefined,
        generateEpub: async () => Buffer.from('EPUB'),
      },
    );
    expect(epubSpoilerRes.status).toBe(200);

    const builtDeps = buildLibraryDownloadDeps({
      verifyIdToken: async (tok) => {
        if (tok === 'bad') throw new Error('invalid');
        return { uid: 'u-bearer' };
      },
      verifySession: async () => ({
        uid: 'u-sess',
        role: 'recantiano',
        features: ['read:library'],
      }),
      getUserDoc: async () => ({
        exists: true,
        data: () => ({ role: 'admin', features: ['*'], birthdate: '1990-01-01' }),
      }),
      hasReadingProgress: async () => true,
      hasContentGrant: async () => false,
      getBook: async () => book,
      listChapters: async () => chapters,
    });
    expect(
      (
        await builtDeps.verifyRequest(
          new NextRequest('http://localhost', { headers: { authorization: 'Bearer ok' } }),
        )
      )?.uid,
    ).toBe('u-bearer');
    expect(
      (
        await builtDeps.verifyRequest(
          new NextRequest('http://localhost', { headers: { authorization: 'Bearer bad' } }),
        )
      )?.uid,
    ).toBe('u-sess');
    expect(await builtDeps.userHasProgress('u1', 'b1')).toBe(true);
    expect(await builtDeps.userHasGrant('u1', 'b1')).toBe(false);
    expect((await builtDeps.getBook('b1'))?.id).toBe('b1');
    expect(await builtDeps.listChapters('b1')).toHaveLength(3);

    // animationsRoutes catches
    expect(
      (
        await handleAnimationsListGet({
          readLocalFiles: async () => {
            throw new Error('fs err');
          },
          listR2Files: async () => {
            throw new Error('r2 err');
          },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await handleAnimationsDelete(
          new Request('http://localhost?url=https://cdn.test/cms/animations/a.json'),
          {
            deleteR2File: async () => {
              throw new Error('del err');
            },
          },
        )
      ).status,
    ).toBe(500);
    expect(
      (
        await handleAnimationProxyGet(new Request('http://localhost?url=https://cdn.test/b.json'), {
          readLocalFile: async () => null,
          fetchRemote: async () => ({ ok: false, statusText: 'Not Found', json: async () => ({}) }),
        })
      ).status,
    ).toBe(500);
    const noFileFd = new FormData();
    expect(
      (
        await handleAnimationUploadPost(
          new Request('http://localhost', { method: 'POST', body: noFileFd }),
          {
            uploadFile: async () => '',
          },
        )
      ).status,
    ).toBe(400);
    const goodFd = new FormData();
    goodFd.set('file', new File(['{"v":"5","layers":[]}'], 'a.json', { type: 'application/json' }));
    expect(
      (
        await handleAnimationUploadPost(
          new Request('http://localhost', { method: 'POST', body: goodFd }),
          {
            uploadFile: async () => {
              throw new Error('up err');
            },
          },
        )
      ).status,
    ).toBe(500);

    // youtubeRoutes 401 & 500
    const anon = async () => null;
    const authed = async () => ({ uid: 'u1' });
    expect(
      (
        await handleYouTubeAuthGet('http://localhost/api/youtube/auth', {
          verifySession: anon,
          getAuthUrl: () => '',
        })
      ).headers.get('location'),
    ).toContain('/app/login');
    expect(
      (await handleYouTubeStatusGet({ verifySession: anon, getTokens: async () => null })).status,
    ).toBe(401);
    expect(
      (
        await handleYouTubeMetadataGet('http://localhost/api/youtube/metadata?id=1', {
          verifySession: anon,
          getVideoMetadata: async () => null,
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await handleYouTubeMetadataGet('http://localhost/api/youtube/metadata?id=1', {
          verifySession: authed,
          getVideoMetadata: async () => {
            throw new Error('yt err');
          },
        })
      ).status,
    ).toBe(500);
    expect(
      (
        await handleYouTubeUploadSessionPost(
          new Request('http://localhost', { method: 'POST', body: '{}' }),
          {
            verifySession: anon,
            createResumableSession: async () => '',
          },
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await handleYouTubeVideosGet('http://localhost/api/youtube/videos', {
          verifySession: anon,
          listMyVideos: async () => [],
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await handleYouTubeVideosGet('http://localhost/api/youtube/videos', {
          verifySession: authed,
          listMyVideos: async () => {
            throw new Error('yt fail');
          },
        })
      ).status,
    ).toBe(500);

    // adminRoutes 500 catches
    expect(
      (
        await handleEmailConfigGet({
          getEmailConfig: async () => {
            throw new Error('err');
          },
        })
      ).status,
    ).toBe(500);
    expect(
      (
        await handleEmailConfigPut(
          new Request('http://localhost', { method: 'PUT', body: '{bad' }),
          {
            updateEmailConfig: async () => {},
          },
        )
      ).status,
    ).toBe(500);
    expect(
      (
        await handleSettingsGet({
          getSettingsDoc: async () => {
            throw new Error('err');
          },
        })
      ).status,
    ).toBe(500);
    expect(
      (
        await handleSettingsPost(
          new Request('http://localhost', { method: 'POST', body: '{bad' }),
          {
            saveSettingsDoc: async () => {},
          },
        )
      ).status,
    ).toBe(500);

    // formsRoutes 500 catches
    expect(
      (
        await handleContactSubmitPost(
          new NextRequest('http://localhost', { method: 'POST', body: '{bad' }),
          {
            submissions: {
              create: async () => ({}) as never,
              getRecentSubmissions: async () => [],
              markAsRead: async () => {},
              markAsReplied: async () => {},
              archive: async () => {},
            },
          },
        )
      ).status,
    ).toBe(500);
    expect(
      (
        await handleStorySubmitPost(
          new NextRequest('http://localhost', { method: 'POST', body: '{bad' }),
          {
            submissions: {
              create: async () => ({}) as never,
              getRecentSubmissions: async () => [],
              markAsRead: async () => {},
              markAsReplied: async () => {},
              archive: async () => {},
            },
          },
        )
      ).status,
    ).toBe(500);
    expect(
      (
        await handleSubmissionsGet({
          getRecentSubmissions: async () => {
            throw new Error('err');
          },
        })
      ).status,
    ).toBe(500);
    expect(
      (
        await handleSubmissionStatusPut(
          new NextRequest('http://localhost', {
            method: 'PUT',
            body: JSON.stringify({ status: 'read' }),
          }),
          'id1',
          {
            markAsRead: async () => {
              throw new Error('err');
            },
            markAsReplied: async () => {},
            archive: async () => {},
          },
        )
      ).status,
    ).toBe(500);
  });
});
