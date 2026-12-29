/**
 * @jest-environment node
 */
import {
  FormSubmissionService,
  AdminEmailConfigService,
} from '@/services/firebase/FormSubmissionService';
import { ContentPageServerService } from '@/services/firebase/ContentPageService.server';
import { GmailService } from '@/services/gmail/GmailService';
import { R2StorageService } from '@/services/storage/R2StorageService';
import {
  CalendarAutoSyncService,
  loadFirebaseCalendarAdapter,
} from '@/services/calendar-auto-sync';
import { CalendarAutoSyncCore } from '@/services/calendar-auto-sync.core';
import type { CMSPage } from '@/types/cms-types';
import type { FormSubmission, AdminEmailConfig } from '@/types/form-submissions';
import type { GoogleCalendarConfig } from '@/types/google-calendar';

describe('Wave 8 — Server Services Layer DI Coverage', () => {
  it('FormSubmissionService, AdminEmailConfigService e ContentPageServerService operam via DI', async () => {
    const subs = new Map<string, FormSubmission>();
    const fsSvc = new FormSubmissionService({
      create: async (d) => {
        const s = { ...d, id: 'sub-1' } as FormSubmission;
        subs.set(s.id, s);
        return s;
      },
      queryByField: async (f, v) =>
        Array.from(subs.values()).filter((s) => (s as unknown as Record<string, unknown>)[f] === v),
      update: async (id, d) => {
        const cur = subs.get(id)!;
        subs.set(id, { ...cur, ...d });
      },
      queryRecent: async () => Array.from(subs.values()),
    });
    const createdSub = await fsSvc.create({
      type: 'contact',
      status: 'new',
      submitted_at: new Date().toISOString(),
      data: { name: 'Ana', email: 'a@b.c', subject: 'Oi', message: 'Olá' },
    });
    expect(await fsSvc.getByType('contact')).toHaveLength(1);
    expect(await fsSvc.getByStatus('new')).toHaveLength(1);
    expect(await fsSvc.getNewSubmissions()).toHaveLength(1);
    await fsSvc.markAsRead(createdSub.id);
    await fsSvc.markAsReplied(createdSub.id, 'admin');
    await fsSvc.addNotes(createdSub.id, 'Respondido');
    await fsSvc.archive(createdSub.id);
    expect(await fsSvc.getRecentSubmissions(10)).toHaveLength(1);

    let emailCfg: AdminEmailConfig | null = null;
    const emailCfgSvc = new AdminEmailConfigService({
      get: async () => emailCfg,
      set: async (d) => {
        emailCfg = { ...(emailCfg ?? ({} as AdminEmailConfig)), ...d };
      },
    });
    expect(await emailCfgSvc.getConfig()).toBeNull();
    await emailCfgSvc.updateConfig({ email: 'admin@recanto.org' }, 'u1');
    expect((await emailCfgSvc.getConfig())?.email).toBe('admin@recanto.org');

    const srvPageSvc = new ContentPageServerService({
      queryBySlug: async (slug) =>
        slug === '/home'
          ? ({
              id: 'p1',
              title: 'Home',
              slug: '/home',
              is_published: true,
              blocks: [],
              created_at: '',
            } as unknown as CMSPage)
          : null,
      queryPublished: async () => [],
      getById: async (id) =>
        id === 'p1'
          ? ({
              id: 'p1',
              title: 'Home',
              slug: '/home',
              is_published: true,
              blocks: [],
              created_at: '',
            } as unknown as CMSPage)
          : null,
    });
    expect((await srvPageSvc.getBySlug('/home'))?.id).toBe('p1');
    expect(await srvPageSvc.listPublished()).toEqual([]);
    expect((await srvPageSvc.getById('p1'))?.title).toBe('Home');
  });

  it('GmailService, R2StorageService e CalendarAutoSync operam via DI', async () => {
    const gmail = new GmailService((async () => ({
      ok: true,
      json: async () => ({ id: 'm1' }),
    })) as unknown as typeof fetch);
    await expect(
      gmail.sendContactFormNotification('a@b.c', {
        name: 'Maria',
        email: 'm@recanto.org',
        subject: 'Ajuda',
        message: 'Olá',
      }),
    ).rejects.toThrow(/token not set/i);
    gmail.setAccessToken('tok');
    await gmail.sendContactFormNotification('a@b.c', {
      name: 'Maria',
      email: 'm@recanto.org',
      subject: 'Ajuda',
      message: 'Olá',
    });
    await gmail.sendStoryFormNotification('a@b.c', {
      name: 'Maria',
      email: 'm@recanto.org',
      story: 'Testemunho',
      consent: true,
    });

    const objects = new Map<string, Buffer>();
    const r2 = new R2StorageService({
      client: {
        putObject: async ({ Key, Body }) => {
          objects.set(Key, Body);
        },
        deleteObject: async ({ Key }) => {
          objects.delete(Key);
        },
        listObjects: async ({ Prefix }) => ({
          Contents: Array.from(objects.keys())
            .filter((k) => k.startsWith(Prefix))
            .map((Key) => ({ Key })),
        }),
      },
      config: { bucketName: 'recanto', publicUrl: 'https://cdn.recanto.org' },
    });
    const uploadedUrl = await r2.uploadFile(
      Object.assign(Buffer.from('hello'), { name: 'doc.txt', type: 'text/plain' }),
      'docs',
      'cms',
      'custom.txt',
    );
    expect(uploadedUrl).toContain('https://cdn.recanto.org');
    expect(await r2.listFiles('cms/docs/')).toHaveLength(1);
    await r2.deleteFile(uploadedUrl);

    const calSync = new CalendarAutoSyncService(
      async () => ({
        getEnabledConfigs: async () => [
          {
            userId: 'u1',
            config: { syncEnabled: true, calendarId: 'primary' } as unknown as GoogleCalendarConfig,
          },
        ],
        getUserRole: async () => 'admin',
        syncFromGoogleCalendar: async () => ({ eventsAdded: 2 }),
        getFutureEvents: async () => [
          {
            id: 'e1',
            title: 'Culto',
            description: '',
            type: 'oracao',
            start: '2026-06-01T19:00:00Z',
            end: '2026-06-01T20:00:00Z',
            is_public: true,
            target_audience: ['admin'],
            created_by: 'u1',
            created_at: '',
          },
        ],
        getEventById: async (id) =>
          id === 'e1'
            ? {
                id: 'e1',
                title: 'Culto',
                description: '',
                type: 'oracao',
                start: '2026-06-01T19:00:00Z',
                end: '2026-06-01T20:00:00Z',
                is_public: true,
                target_audience: ['admin'],
                created_by: 'u1',
                created_at: '',
              }
            : null,
        createEventInGoogle: async () => 'g-1',
        updateEventInGoogle: async () => {},
        updateEventSyncFields: async () => {},
      }),
      () => 60000,
    );
    calSync.startAutoSync();
    calSync.startAutoSync();
    await calSync.syncEvent('e1');
    await expect(calSync.syncEvent('missing')).rejects.toThrow();
    calSync.stopAutoSync();

    const coreSync = new CalendarAutoSyncCore(async () => ({
      getEnabledConfigs: async () => [],
      getUserRole: async () => null,
      syncFromGoogleCalendar: async () => ({ eventsAdded: 0 }),
      getFutureEvents: async () => [],
      getEventById: async () => null,
      createEventInGoogle: async () => 'g1',
      updateEventInGoogle: async () => {},
      updateEventSyncFields: async () => {},
    }));
    expect(await coreSync.syncAllUsers()).toEqual({
      totalImported: 0,
      totalExported: 0,
      errors: 0,
    });

    const fbAdapter = await loadFirebaseCalendarAdapter({
      firestore: {
        collection: () => ({
          where: () => ({
            limit: () => ({ get: async () => ({ docs: [] }) }),
            get: async () => ({ docs: [] }),
          }),
          doc: () => ({
            get: async () => ({ exists: false, id: '1', data: () => undefined }),
            update: async () => {},
          }),
        }),
      },
      googleCalendarService: {
        syncFromGoogleCalendar: async () => ({ eventsAdded: 1 }),
        createEventInGoogle: async () => 'g-new',
        updateEventInGoogle: async () => {},
      },
    });
    expect(await fbAdapter.getEnabledConfigs()).toEqual([]);
    expect(await fbAdapter.getUserRole('u1')).toBeNull();
    expect(await fbAdapter.getEventById('e1')).toBeNull();
    expect(await fbAdapter.getFutureEvents('2026-01-01', 10)).toEqual([]);
    await fbAdapter.updateEventSyncFields('e1', { last_synced_at: '2026-01-01' });
  });
});
