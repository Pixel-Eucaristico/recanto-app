/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import {
  handleEmailConfigGet,
  handleEmailConfigPut,
  handleSettingsGet,
  handleSettingsPost,
  handleDebugEnvGet,
} from '@/app/api/admin/adminRoutes.core';
import { handleContactSendPost } from '@/app/api/contact/contactSend.core';
import { handleEnvHealthGet } from '@/app/api/env/health/healthRoute.core';
import {
  handleContactSubmitPost,
  handleStorySubmitPost,
  handleSubmissionsGet,
  handleSubmissionStatusPut,
  type FormsSubmissionsRepo,
} from '@/app/api/forms/formsRoutes.core';
import {
  handleMainContentGet,
  handleMainContentPut,
} from '@/app/api/main-content/mainContentRoute.core';
import {
  handleUploadR2Delete,
  handleUploadR2Get,
  handleUploadR2Post,
} from '@/app/api/upload/r2/uploadR2Route.core';
import type { AdminEmailConfig, FormSubmission } from '@/types/form-submissions';

describe('app/api/forms/*', () => {
  function makeFormsSetup() {
    const store: FormSubmission[] = [];
    const actions: Array<{ id: string; op: string; arg?: string }> = [];
    let seq = 1;
    const repo: FormsSubmissionsRepo = {
      async create(data) {
        const s: FormSubmission = { id: `sub-${seq++}`, ...data };
        store.push(s);
        return s;
      },
      async getRecentSubmissions() {
        return [...store];
      },
      async markAsRead(id) {
        actions.push({ id, op: 'read' });
      },
      async markAsReplied(id, by) {
        actions.push({ id, op: 'replied', arg: by });
      },
      async archive(id) {
        actions.push({ id, op: 'archived' });
      },
    };
    return { repo, store, actions };
  }

  it('validates contact and story forms (400/200/500), dispatches best-effort notifications, and handles status updates', async () => {
    const { repo, actions } = makeFormsSetup();
    const originalError = console.error;
    console.error = () => {};
    try {
      const badContact = new NextRequest('http://localhost/api/forms/contact', {
        method: 'POST',
        body: JSON.stringify({ name: 'Ana' }),
      });
      expect((await handleContactSubmitPost(badContact, { submissions: repo })).status).toBe(400);

      let sentTo: string | null = null;
      const okContact = new NextRequest('http://localhost/api/forms/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Ana',
          email: 'ana@test.dev',
          subject: 'Dúvida',
          message: 'Olá!',
        }),
      });
      const resContact = await handleContactSubmitPost(okContact, {
        submissions: repo,
        notifications: {
          getEmailConfig: async () => ({
            email: 'admin@test.dev',
            name: 'Admin',
            notify_on_contact: true,
            notify_on_story: true,
            updated_at: '2026-01-01T00:00:00Z',
            updated_by: 'admin-1',
          }),
          getAccessToken: () => 'tok-123',
          sendContactEmail: async (_tok, to) => {
            sentTo = to;
          },
        },
      });
      expect(resContact.status).toBe(200);
      expect(sentTo).toBe('admin@test.dev');

      // Story validation & swallowed notification error
      const badStory = new NextRequest('http://localhost/api/forms/story', {
        method: 'POST',
        body: JSON.stringify({ name: 'João', email: 'j@t.dev', story: 'Test' }),
      });
      expect((await handleStorySubmitPost(badStory, { submissions: repo })).status).toBe(400);

      const okStory = new NextRequest('http://localhost/api/forms/story', {
        method: 'POST',
        body: JSON.stringify({
          name: 'João',
          email: 'j@t.dev',
          story: 'Meu testemunho',
          consent: true,
        }),
      });
      const resStory = await handleStorySubmitPost(okStory, {
        submissions: repo,
        notifications: {
          getEmailConfig: async () => {
            throw new Error('gmail offline');
          },
        },
      });
      expect(resStory.status).toBe(200);

      // List & status updates
      const listRes = await handleSubmissionsGet(repo);
      expect(listRes.status).toBe(200);
      expect(await listRes.json()).toHaveLength(2);

      for (const status of ['read', 'replied', 'archived'] as const) {
        const putReq = new NextRequest('http://localhost/api/forms/submissions/sub-1/status', {
          method: 'PUT',
          body: JSON.stringify({ status }),
        });
        expect((await handleSubmissionStatusPut(putReq, 'sub-1', repo)).status).toBe(200);
      }
      expect(actions.map((a) => a.op)).toEqual(['read', 'replied', 'archived']);

      // 500 error branches
      const brokenRepo: FormsSubmissionsRepo = {
        create: async () => {
          throw new Error('db fail');
        },
        getRecentSubmissions: async () => {
          throw new Error('db fail');
        },
        markAsRead: async () => {
          throw new Error('db fail');
        },
        markAsReplied: async () => {},
        archive: async () => {},
      };
      expect(
        (
          await handleContactSubmitPost(
            new NextRequest('http://localhost/api/forms/contact', {
              method: 'POST',
              body: JSON.stringify({ name: 'A', email: 'a@b.com', subject: 'S', message: 'M' }),
            }),
            { submissions: brokenRepo },
          )
        ).status,
      ).toBe(500);
      expect(
        (
          await handleStorySubmitPost(
            new NextRequest('http://localhost/api/forms/story', {
              method: 'POST',
              body: JSON.stringify({ name: 'A', email: 'a@b.com', story: 'S', consent: true }),
            }),
            { submissions: brokenRepo },
          )
        ).status,
      ).toBe(500);
      expect((await handleSubmissionsGet(brokenRepo)).status).toBe(500);
      expect(
        (
          await handleSubmissionStatusPut(
            new NextRequest('http://localhost/api/forms/submissions/s1/status', {
              method: 'PUT',
              body: JSON.stringify({ status: 'read' }),
            }),
            's1',
            brokenRepo,
          )
        ).status,
      ).toBe(500);
    } finally {
      console.error = originalError;
    }
  });
});

describe('app/api/contact/send', () => {
  function makeContactDeps(overrides: Partial<Parameters<typeof handleContactSendPost>[1]> = {}) {
    return {
      getAdminConfig: async () => ({ email: 'dest@test.dev' }) as AdminEmailConfig,
      sendSmtp: async () => {},
      getGmailOAuth: async () => ({
        exists: true,
        data: { access_token: 'tok', refresh_token: 'ref', expires_at: '2099-01-01T00:00:00Z' },
      }),
      refreshGmailToken: async () => ({ access_token: 'new-tok', expiry_date: 3600000 }),
      saveGmailOAuth: async () => {},
      sendGmailRaw: async () => {},
      ...overrides,
    };
  }

  it('handles validation (400), missing config/SMTP (503), SMTP 200, Gmail refresh 401/200, and 500', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const badReq = new NextRequest('http://localhost/api/contact/send', {
        method: 'POST',
        body: JSON.stringify({ name: 'Ana' }),
      });
      expect((await handleContactSendPost(badReq, makeContactDeps())).status).toBe(400);

      const mkReq = (extra: Record<string, unknown> = {}) =>
        new NextRequest('http://localhost/api/contact/send', {
          method: 'POST',
          body: JSON.stringify({ name: 'Ana', email: 'ana@t.dev', message: 'Oi', ...extra }),
        });

      expect(
        (
          await handleContactSendPost(
            mkReq(),
            makeContactDeps({ getAdminConfig: async () => null }),
          )
        ).status,
      ).toBe(503);

      expect(
        (
          await handleContactSendPost(
            mkReq(),
            makeContactDeps({
              getAdminConfig: async () =>
                ({ email: 'd@t.dev', provider: 'smtp' }) as AdminEmailConfig,
            }),
          )
        ).status,
      ).toBe(503);

      let smtpSubject = '';
      const smtpRes = await handleContactSendPost(
        mkReq({ type: 'vocational', phone: '999' }),
        makeContactDeps({
          getAdminConfig: async () =>
            ({
              email: 'd@t.dev',
              provider: 'smtp',
              smtp: { host: 'smtp.t.dev', port: 465, user: 'u', pass: 'p', secure: true },
            }) as AdminEmailConfig,
          sendSmtp: async ({ subject }) => {
            smtpSubject = subject;
          },
        }),
      );
      expect(smtpRes.status).toBe(200);
      expect(smtpSubject).toContain('[Vocacional]');

      expect(
        (
          await handleContactSendPost(
            mkReq(),
            makeContactDeps({ getGmailOAuth: async () => ({ exists: false }) }),
          )
        ).status,
      ).toBe(503);

      expect(
        (
          await handleContactSendPost(
            mkReq(),
            makeContactDeps({
              getGmailOAuth: async () => ({
                exists: true,
                data: { expires_at: '2020-01-01T00:00:00Z' },
              }),
            }),
          )
        ).status,
      ).toBe(401);

      expect(
        (
          await handleContactSendPost(
            mkReq(),
            makeContactDeps({
              getGmailOAuth: async () => ({
                exists: true,
                data: { expires_at: '2020-01-01T00:00:00Z', refresh_token: 'ref' },
              }),
              refreshGmailToken: async () => {
                throw new Error('revoked');
              },
            }),
          )
        ).status,
      ).toBe(401);

      let sentToken = '';
      const refreshedRes = await handleContactSendPost(
        mkReq(),
        makeContactDeps({
          getGmailOAuth: async () => ({
            exists: true,
            data: { expires_at: '2020-01-01T00:00:00Z', refresh_token: 'ref' },
          }),
          sendGmailRaw: async (tok) => {
            sentToken = tok;
          },
        }),
      );
      expect(refreshedRes.status).toBe(200);
      expect(sentToken).toBe('new-tok');

      expect(
        (
          await handleContactSendPost(
            mkReq(),
            makeContactDeps({
              sendGmailRaw: async () => {
                throw new Error('network');
              },
            }),
          )
        ).status,
      ).toBe(500);
    } finally {
      console.error = originalError;
    }
  });
});

describe('app/api/env/health, main-content, upload/r2 & admin/*', () => {
  it('handles env/health for invalid, public, and admin contexts without leaking secrets', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const fail = await handleEnvHealthGet({
        loadEnv: async () => {
          throw new Error('missing var');
        },
        isAdmin: async () => false,
      });
      expect(fail.status).toBe(500);

      const pub = await handleEnvHealthGet({
        loadEnv: async () => ({ FIREBASE_PROJECT_ID: 'secret-id' }),
        isAdmin: async () => false,
      });
      expect(await pub.json()).toEqual({ valid: true });

      const adm = await handleEnvHealthGet({
        loadEnv: async () => ({
          FIREBASE_PROJECT_ID: 'secret-id',
          NEXT_PUBLIC_MEDIA_MAX_MB: 10,
        }),
        isAdmin: async () => true,
      });
      const admBody = await adm.json();
      expect(admBody.valid).toBe(true);
      expect(admBody.server.FIREBASE_PROJECT_ID).toBe('(definido)');
      expect(admBody.server.R2_BUCKET_NAME).toBe('(vazio)');
    } finally {
      console.error = originalError;
    }
  });

  it('handles main-content GET and PUT (200/400/500)', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      let stored = JSON.stringify({ communityFeedbacks: [], projects: [], evangelization: {} });
      const getOk = await handleMainContentGet({ readContent: async () => stored });
      expect(getOk.status).toBe(200);

      expect(
        (
          await handleMainContentGet({
            readContent: async () => {
              throw new Error('enoent');
            },
          })
        ).status,
      ).toBe(500);

      expect(
        (
          await handleMainContentPut(
            new NextRequest('http://localhost/api/main-content', {
              method: 'PUT',
              body: JSON.stringify({}),
            }),
            { writeContent: async () => {} },
          )
        ).status,
      ).toBe(400);

      expect(
        (
          await handleMainContentPut(
            new NextRequest('http://localhost/api/main-content', {
              method: 'PUT',
              body: JSON.stringify({ communityFeedbacks: [1], projects: [], evangelization: {} }),
            }),
            {
              writeContent: async (s) => {
                stored = s;
              },
            },
          )
        ).status,
      ).toBe(200);
      expect(JSON.parse(stored).communityFeedbacks).toEqual([1]);

      expect(
        (
          await handleMainContentPut(
            new NextRequest('http://localhost/api/main-content', {
              method: 'PUT',
              body: JSON.stringify({ communityFeedbacks: [], projects: [], evangelization: {} }),
            }),
            {
              writeContent: async () => {
                throw new Error('rofs');
              },
            },
          )
        ).status,
      ).toBe(500);
    } finally {
      console.error = originalError;
    }
  });

  it('handles upload/r2 GET (503/200), POST (400/200/500), and DELETE (400/200/500)', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      expect((await handleUploadR2Get({})).status).toBe(503);
      expect(
        (
          await handleUploadR2Get({
            R2_ACCOUNT_ID: '1',
            R2_ACCESS_KEY_ID: '2',
            R2_SECRET_ACCESS_KEY: '3',
            R2_BUCKET_NAME: 'b',
          })
        ).status,
      ).toBe(200);

      const emptyReq = new NextRequest('http://localhost/api/upload/r2', {
        method: 'POST',
        body: new FormData(),
      });
      expect((await handleUploadR2Post(emptyReq, { uploadFile: async () => 'url' })).status).toBe(
        400,
      );

      const fdBad = new FormData();
      fdBad.set('file', new File(['x'], 'script.exe', { type: 'application/x-msdownload' }));
      expect(
        (
          await handleUploadR2Post(
            new NextRequest('http://localhost/api/upload/r2', { method: 'POST', body: fdBad }),
            { uploadFile: async () => 'url' },
          )
        ).status,
      ).toBe(400);

      const fdOk = new FormData();
      fdOk.set('file', new File(['{"a":1}'], 'anim.json', { type: 'text/plain' }));
      const okPost = await handleUploadR2Post(
        new NextRequest('http://localhost/api/upload/r2', { method: 'POST', body: fdOk }),
        { uploadFile: async () => 'https://cdn.test/anim.json' },
      );
      expect(okPost.status).toBe(200);
      expect(await okPost.json()).toEqual({ url: 'https://cdn.test/anim.json' });

      expect(
        (
          await handleUploadR2Post(
            new NextRequest('http://localhost/api/upload/r2', { method: 'POST', body: fdOk }),
            {
              uploadFile: async () => {
                throw new Error('s3 err');
              },
            },
          )
        ).status,
      ).toBe(500);

      expect(
        (
          await handleUploadR2Delete(
            new NextRequest('http://localhost/api/upload/r2', { method: 'DELETE' }),
            { deleteFile: async () => {} },
          )
        ).status,
      ).toBe(400);

      expect(
        (
          await handleUploadR2Delete(
            new NextRequest('http://localhost/api/upload/r2?url=https://cdn.test/a.png', {
              method: 'DELETE',
            }),
            { deleteFile: async () => {} },
          )
        ).status,
      ).toBe(200);

      expect(
        (
          await handleUploadR2Delete(
            new NextRequest('http://localhost/api/upload/r2?url=x', { method: 'DELETE' }),
            {
              deleteFile: async () => {
                throw new Error('del fail');
              },
            },
          )
        ).status,
      ).toBe(500);
    } finally {
      console.error = originalError;
    }
  });

  it('handles admin email-config, settings, and debug-env routes', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const defEmail = await handleEmailConfigGet({ getEmailConfig: async () => null });
      expect((await defEmail.json()).notify_on_contact).toBe(true);

      const savedEmail = await handleEmailConfigGet({
        getEmailConfig: async () => ({
          email: 'a@b.com',
          name: 'Admin',
          notify_on_contact: false,
          notify_on_story: true,
          updated_at: '2026-01-01T00:00:00Z',
          updated_by: 'admin-1',
        }),
      });
      expect((await savedEmail.json()).email).toBe('a@b.com');

      expect(
        (
          await handleEmailConfigPut(
            new Request('http://localhost', {
              method: 'PUT',
              body: JSON.stringify({ email: 'new@b.com' }),
            }),
            { updateEmailConfig: async () => {} },
          )
        ).status,
      ).toBe(200);

      const defSettings = await handleSettingsGet({
        getSettingsDoc: async () => ({ exists: false }),
      });
      expect((await defSettings.json()).dashboard_theme_light).toBe('recanto-light');

      const docSettings = await handleSettingsGet({
        getSettingsDoc: async () => ({
          exists: true,
          data: () => ({ id: 'global', custom: true }),
        }),
      });
      expect((await docSettings.json()).custom).toBe(true);

      expect(
        (
          await handleSettingsPost(
            new Request('http://localhost', { method: 'POST', body: JSON.stringify({ a: 1 }) }),
            { saveSettingsDoc: async () => {} },
          )
        ).status,
      ).toBe(200);

      const dbg = await handleDebugEnvGet({
        FIREBASE_PROJECT_ID: 'proj',
        FIREBASE_CLIENT_EMAIL: 'svc@proj.iam',
        FIREBASE_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----',
        FIREBASE_SERVICE_ACCOUNT_KEY: '{"type":"service_account"}',
        NODE_ENV: 'test',
      });
      const dbgBody = await dbg.json();
      expect(dbgBody.env.FIREBASE_CLIENT_EMAIL).toBe('svc@p...');
      expect(dbgBody.env.FIREBASE_PRIVATE_KEY.validFormat).toBe(true);
      expect(dbgBody.env.FIREBASE_SERVICE_ACCOUNT_KEY.isJson).toBe(true);
    } finally {
      console.error = originalError;
    }
  });
});
