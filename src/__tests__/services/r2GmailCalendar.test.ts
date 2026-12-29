import {
  CalendarAutoSyncCore,
  type CalendarAutoSyncAdapter,
} from '@/services/calendar-auto-sync.core';
import { GmailService } from '@/services/gmail/GmailService';
import {
  R2StorageServiceCore,
  buildR2FileKey,
  sanitizeR2Config,
} from '@/services/storage/R2StorageService.core';
import type { Event } from '@/types/firebase-entities';
import type { GoogleCalendarConfig } from '@/types/google-calendar';

describe('R2StorageService.core', () => {
  it('sanitizes quoted env vars and trailing slash on publicUrl', () => {
    const cfg = sanitizeR2Config({
      NODE_ENV: 'test',
      R2_BUCKET_NAME: '"recanto-bucket" ',
      NEXT_PUBLIC_R2_PUBLIC_URL: '"https://cdn.example.com/"',
      R2_ACCOUNT_ID: ' acc123 ',
      R2_ACCESS_KEY_ID: '"key"',
      R2_SECRET_ACCESS_KEY: '"secret"',
    });

    expect(cfg).toEqual({
      bucketName: 'recanto-bucket',
      publicUrl: 'https://cdn.example.com',
      accountId: 'acc123',
      accessKeyId: 'key',
      secretAccessKey: 'secret',
    });
  });

  it('builds sanitized keys with and without date prefixes', () => {
    const fixedDate = new Date(2026, 2, 9); // 2026-03-09
    expect(buildR2FileKey('Foto Legal!.JPG', 'cms/images', 'cms', undefined, fixedDate, 1700)).toBe(
      'cms/images/2026/03/09/1700-foto_legal_.jpg',
    );
    expect(
      buildR2FileKey('doc.pdf', 'materials/2026/03', 'cms', 'custom.pdf', fixedDate, 1700),
    ).toBe('cms/materials/2026/03/custom.pdf');
  });

  it('uploads, deletes and lists files using the storage adapter', async () => {
    const uploaded: Array<{ Key: string; ContentType: string }> = [];
    const deleted: string[] = [];

    const core = new R2StorageServiceCore(
      {
        async putObject(params) {
          uploaded.push({ Key: params.Key, ContentType: params.ContentType });
        },
        async deleteObject(params) {
          deleted.push(params.Key);
        },
        async listObjects() {
          return {
            Contents: [{ Key: 'cms/docs/' }, { Key: 'cms/docs/a.pdf' }, { Key: 'cms/docs/b.pdf' }],
          };
        },
      },
      { bucketName: 'bkt', publicUrl: 'https://cdn.example.com' },
      () => new Date(2026, 2, 9),
      () => 555,
    );

    const buf = Object.assign(Buffer.from('abc'), {
      name: 'meu arquivo.pdf',
      type: 'application/pdf',
    });
    const url = await core.uploadFile(buf, 'docs', 'cms');
    expect(url).toBe('https://cdn.example.com/cms/docs/2026/03/09/555-meu_arquivo.pdf');
    expect(uploaded[0].ContentType).toBe('application/pdf');

    await core.deleteFile(url);
    expect(deleted).toEqual(['cms/docs/2026/03/09/555-meu_arquivo.pdf']);

    await expect(core.deleteFile('https://other-host.example/file.pdf')).rejects.toThrow(
      'URL de exclusão inválida',
    );

    expect(await core.listFiles('cms/docs')).toEqual([
      'https://cdn.example.com/cms/docs/a.pdf',
      'https://cdn.example.com/cms/docs/b.pdf',
    ]);
  });
});

describe('GmailService', () => {
  it('requires access token and sends contact and story notifications via injected fetch', async () => {
    const requests: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
    const service = new GmailService(async (url, init) => {
      requests.push({
        url: String(url),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: String(init?.body ?? ''),
      });
      return {
        ok: true,
        json: async () => ({ id: 'msg-1' }),
      } as Response;
    });

    await expect(
      service.sendContactFormNotification('admin@recanto.org', {
        name: 'Maria',
        email: 'maria@example.com',
        subject: 'Duvida',
        message: 'Linha 1\nLinha 2',
      }),
    ).rejects.toThrow('Gmail access token not set');

    service.setAccessToken('oauth-token-123');
    await service.sendContactFormNotification('admin@recanto.org', {
      name: 'Maria',
      email: 'maria@example.com',
      phone: '11999999999',
      subject: 'Duvida',
      message: 'Linha 1\nLinha 2',
    });

    await service.sendStoryFormNotification('admin@recanto.org', {
      name: 'Joao',
      email: 'joao@example.com',
      age: 30,
      city: 'Sao Paulo',
      story: 'Testemunho\nCompleto',
      consent: true,
    });

    expect(requests).toHaveLength(2);
    expect(requests[0].headers.Authorization).toBe('Bearer oauth-token-123');
    expect(JSON.parse(requests[0].body).raw).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('surfaces Gmail API error messages when response is not ok', async () => {
    const service = new GmailService(async () => {
      return {
        ok: false,
        json: async () => ({ error: { message: 'Invalid Credentials' } }),
      } as Response;
    });
    service.setAccessToken('expired');

    await expect(
      service.sendContactFormNotification('admin@recanto.org', {
        name: 'A',
        email: 'a@b.com',
        subject: 'S',
        message: 'M',
      }),
    ).rejects.toThrow('Failed to send email: Invalid Credentials');
  });
});

describe('CalendarAutoSyncCore', () => {
  const sampleConfig: GoogleCalendarConfig = {
    userId: 'u-admin',
    calendarId: 'primary',
    tokens: {
      access_token: 'a',
      refresh_token: 'r',
      scope: 'calendar',
      token_type: 'Bearer',
      expiry_date: 999999,
    },
    syncEnabled: true,
  };

  const makeEvent = (overrides: Partial<Event>): Event => ({
    id: 'ev-1',
    title: 'Evento',
    description: 'Desc',
    type: 'reuniao',
    start: '2026-06-01T10:00:00Z',
    end: '2026-06-01T11:00:00Z',
    target_audience: ['admin'],
    is_public: false,
    created_by: 'u-admin',
    created_at: '2026-05-01T00:00:00Z',
    ...overrides,
  });

  it('syncs users respecting public/admin visibility and exports unsynced future events', async () => {
    const updatedFields: Array<{ eventId: string; googleId?: string }> = [];
    const createdFor: string[] = [];

    const events = [
      makeEvent({ id: 'ev-priv', is_public: false }),
      makeEvent({ id: 'ev-pub', is_public: true }),
      makeEvent({ id: 'ev-done', is_public: true, google_calendar_id: 'already' }),
    ];

    const adapter: CalendarAutoSyncAdapter = {
      getEnabledConfigs: async () => [
        { userId: 'u-admin', config: sampleConfig },
        { userId: 'u-member', config: { ...sampleConfig, userId: 'u-member' } },
      ],
      getUserRole: async (uid) => (uid === 'u-admin' ? 'admin' : 'missionario'),
      syncFromGoogleCalendar: async () => ({ eventsAdded: 2 }),
      getFutureEvents: async () => events,
      getEventById: async (id) => events.find((e) => e.id === id) ?? null,
      createEventInGoogle: async (evt, cfg) => {
        createdFor.push(`${cfg.userId}:${evt.id}`);
        return `g-${evt.id}`;
      },
      updateEventInGoogle: async (evt) => {
        updatedFields.push({ eventId: evt.id, googleId: evt.google_calendar_id });
      },
      updateEventSyncFields: async (eventId, fields) => {
        updatedFields.push({ eventId, googleId: fields.google_calendar_id });
      },
    };

    const core = new CalendarAutoSyncCore(
      async () => adapter,
      () => 60000,
      () => new Date('2026-05-01T00:00:00Z'),
    );

    const summary = await core.syncAllUsers();
    expect(summary).toEqual({ totalImported: 4, totalExported: 3, errors: 0 });
    expect(createdFor).toEqual(['u-admin:ev-priv', 'u-admin:ev-pub', 'u-member:ev-pub']);

    await core.syncEvent('ev-done');
    expect(updatedFields).toContainEqual({ eventId: 'ev-done', googleId: 'already' });
    await expect(core.syncEvent('missing')).rejects.toThrow('Evento não encontrado');

    core.startAutoSync();
    expect(core.isRunning()).toBe(true);
    core.stopAutoSync();
    expect(core.isRunning()).toBe(false);
  });
});
