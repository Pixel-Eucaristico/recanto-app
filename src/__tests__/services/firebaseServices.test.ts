import { AppConfigService } from '@/services/firebase/AppConfigService';
import {
  removeUndefinedValues,
  type FirebaseServiceStore,
  type FirestoreQueryFilter,
} from '@/services/firebase/BaseFirebaseService.core';
import { ContentPageServiceCore } from '@/services/firebase/ContentPageService.core';
import { createUserProfileCore } from '@/services/firebase/createUserProfile.core';
import { DonationServiceCore } from '@/services/firebase/DonationService.core';
import {
  EventServiceCore,
  type EventCalendarSyncAdapter,
  type EventServiceStore,
} from '@/services/firebase/EventService.core';
import {
  AdminEmailConfigServiceCore,
  FormSubmissionServiceCore,
} from '@/services/firebase/FormSubmissionService.core';
import { ForumPostServiceCore, ForumTopicServiceCore } from '@/services/firebase/ForumService.core';
import { MaterialServiceCore } from '@/services/firebase/MaterialService.core';
import { UserServiceCore } from '@/services/firebase/UserService.core';
import type { CMSPage } from '@/types/cms-types';
import type {
  Donation,
  Event,
  FirebaseUser,
  ForumPost,
  ForumTopic,
  Material,
} from '@/types/firebase-entities';
import type { AdminEmailConfig, FormSubmission } from '@/types/form-submissions';
import type { GoogleCalendarConfig } from '@/types/google-calendar';

function createInMemoryStore<T extends { id: string }>(
  initial: T[] = [],
): {
  items: Map<string, T>;
  lastFilters: FirestoreQueryFilter[][];
  store: FirebaseServiceStore<T>;
} {
  const items = new Map<string, T>(initial.map((item) => [item.id, { ...item }]));
  const lastFilters: FirestoreQueryFilter[][] = [];
  let seq = 1;

  const matches = (record: T, filter: FirestoreQueryFilter): boolean => {
    const value = (record as Record<string, unknown>)[filter.field];
    switch (filter.operator) {
      case '==':
        return value === filter.value;
      case 'array-contains':
        return Array.isArray(value) && value.includes(filter.value);
      case '>=':
        return String(value ?? '') >= String(filter.value);
      case '<=':
        return String(value ?? '') <= String(filter.value);
      default:
        return false;
    }
  };

  const store: FirebaseServiceStore<T> = {
    async create(data) {
      const id = `doc-${seq++}`;
      const record = { ...data, id } as T;
      items.set(id, record);
      return record;
    },
    async get(id) {
      return items.get(id) ?? null;
    },
    async list(orderByField, direction = 'asc') {
      const all = Array.from(items.values());
      if (!orderByField) return all;
      return all.sort((a, b) => {
        const av = String((a as Record<string, unknown>)[orderByField] ?? '');
        const bv = String((b as Record<string, unknown>)[orderByField] ?? '');
        return direction === 'desc' ? bv.localeCompare(av) : av.localeCompare(bv);
      });
    },
    async update(id, data) {
      const existing = items.get(id);
      if (!existing) return null;
      const updated = { ...existing, ...data };
      items.set(id, updated);
      return updated;
    },
    async delete(id) {
      items.delete(id);
    },
    async queryByField(field, value) {
      return Array.from(items.values()).filter(
        (item) => (item as Record<string, unknown>)[field] === value,
      );
    },
    async queryWithFilters(filters) {
      lastFilters.push(filters);
      return Array.from(items.values()).filter((item) =>
        filters.every((filter) => matches(item, filter)),
      );
    },
  };

  return { items, lastFilters, store };
}

describe('BaseFirebaseService.core removeUndefinedValues', () => {
  it('strips undefined fields recursively while preserving arrays and null', () => {
    const cleaned = removeUndefinedValues({
      a: 1,
      b: undefined,
      c: null,
      d: ['x', undefined],
      nested: { keep: 'ok', drop: undefined },
    });

    expect(cleaned).toEqual({
      a: 1,
      c: null,
      d: ['x', undefined],
      nested: { keep: 'ok' },
    });
  });
});

describe('DonationServiceCore', () => {
  const donations: Donation[] = [
    {
      id: 'd1',
      value: 100,
      method: 'pix',
      donor_id: 'u1',
      date: '2026-01-10',
      status: 'pendente',
      created_at: '2026-01-10T00:00:00Z',
    },
    {
      id: 'd2',
      value: 250,
      method: 'transferencia',
      donor_id: 'u2',
      date: '2026-01-20',
      status: 'confirmado',
      created_at: '2026-01-20T00:00:00Z',
    },
    {
      id: 'd3',
      value: 50,
      method: 'pix',
      donor_id: 'u1',
      date: '2026-02-05',
      status: 'cancelado',
      created_at: '2026-02-05T00:00:00Z',
    },
  ];

  it('queries by status, donor, method and totals by period', async () => {
    const mem = createInMemoryStore(donations);
    const core = new DonationServiceCore(mem.store);

    expect(await core.getDonationsByStatus('confirmado')).toHaveLength(1);
    expect(await core.getDonationsByDonor('u1')).toHaveLength(2);
    expect(await core.getDonationsByMethod('pix')).toHaveLength(2);
    expect(await core.getTotalByPeriod('2026-01-01', '2026-01-31')).toBe(350);

    const confirmed = await core.confirmDonation('d1');
    expect(confirmed?.status).toBe('confirmado');
    const cancelled = await core.cancelDonation('d2');
    expect(cancelled?.status).toBe('cancelado');
  });
});

describe('UserServiceCore & createUserProfileCore', () => {
  const users: FirebaseUser[] = [
    {
      id: 'u1',
      name: 'Maria',
      email: 'maria@example.com',
      role: 'missionario',
      created_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'u2',
      name: 'Pedro',
      email: 'pedro@example.com',
      role: 'recantiano',
      missionario_responsavel_id: 'u1',
      created_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'u3',
      name: 'Jose',
      email: 'jose@example.com',
      role: 'pai',
      filho_recantiano_id: 'u2',
      created_at: '2026-01-01T00:00:00Z',
    },
  ];

  it('queries relationships and updates roles/links', async () => {
    const mem = createInMemoryStore(users);
    const core = new UserServiceCore(mem.store);

    expect((await core.getUserByEmail('maria@example.com'))?.id).toBe('u1');
    expect(await core.getUserByEmail('missing@example.com')).toBeNull();
    expect(await core.getUsersByRole('recantiano')).toHaveLength(1);
    expect(await core.getRecantianosByMissionario('u1')).toHaveLength(1);
    expect((await core.getFilhoRecantiano('u3'))?.id).toBe('u2');
    expect(await core.getFilhoRecantiano('u1')).toBeNull();

    expect((await core.updateRole('u2', 'colaborador'))?.role).toBe('colaborador');
    expect(
      (await core.vincularRecantianoAMissionario('u2', 'u3'))?.missionario_responsavel_id,
    ).toBe('u3');
    expect((await core.vincularPaiAFilho('u3', 'u1'))?.filho_recantiano_id).toBe('u1');
  });

  it('returns existing user by uid, rescues provisional profile by email, and preserves errors safely', async () => {
    const db = new Map<string, FirebaseUser>([
      [
        'prov-1',
        {
          id: 'prov-1',
          name: 'Provisional',
          email: 'novo@example.com',
          role: 'admin',
          features: ['cms'],
          phone: '11999990000',
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      [
        'existing-uid',
        {
          id: 'existing-uid',
          name: 'Ja Existe',
          email: 'ja@example.com',
          role: 'pai',
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
    ]);
    const deletedIds: string[] = [];

    const store = {
      getByUid: async (uid: string) => db.get(uid) ?? null,
      findByEmail: async (email: string) =>
        Array.from(db.values()).find((u) => u.email === email) ?? null,
      deleteProvisionalById: async (id: string) => {
        deletedIds.push(id);
        db.delete(id);
      },
      saveProfile: async (uid: string, userData: FirebaseUser) => {
        db.set(uid, userData);
      },
    };

    const existing = await createUserProfileCore(
      store,
      'existing-uid',
      'X',
      'ja@example.com',
      'pai',
    );
    expect(existing.name).toBe('Ja Existe');

    const rescued = await createUserProfileCore(
      store,
      'auth-uid-99',
      'Novo Admin',
      'novo@example.com',
      'visitante',
      'https://img.example/a.png',
      '1995-03-10',
      () => new Date('2026-03-01T12:00:00.000Z'),
    );
    expect(rescued).toEqual({
      id: 'auth-uid-99',
      name: 'Novo Admin',
      email: 'novo@example.com',
      role: 'admin',
      features: ['cms'],
      phone: '11999990000',
      photo_url: 'https://img.example/a.png',
      birthdate: '1995-03-10',
      created_at: '2026-03-01T12:00:00.000Z',
    });
    expect(deletedIds).toEqual(['prov-1']);
  });
});

describe('ContentPageServiceCore, MaterialServiceCore & ForumServiceCore', () => {
  it('filters published/public pages and detects duplicate slugs', async () => {
    const pages: CMSPage[] = [
      {
        id: 'p1',
        slug: '/sobre',
        title: 'Sobre',
        blocks: [],
        is_published: true,
        target_audience: [null],
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'p2',
        slug: '/interno',
        title: 'Interno',
        blocks: [],
        is_published: true,
        target_audience: ['admin'],
        created_at: '2026-01-02T00:00:00Z',
      },
      {
        id: 'p3',
        slug: '/rascunho',
        title: 'Rascunho',
        blocks: [],
        is_published: false,
        created_at: '2026-01-03T00:00:00Z',
      },
    ];
    const core = new ContentPageServiceCore(createInMemoryStore(pages).store);

    expect(await core.getAll()).toHaveLength(3);
    expect((await core.getBySlug('/sobre'))?.id).toBe('p1');
    expect(await core.getBySlug('/nao-existe')).toBeNull();
    expect(await core.listPublished()).toHaveLength(2);
    expect((await core.listPublic()).map((p) => p.id)).toEqual(['p1']);
    expect(await core.slugExists('/sobre')).toBe(true);
    expect(await core.slugExists('/sobre', 'p1')).toBe(false);
    expect(await core.slugExists('/sobre', 'p2')).toBe(true);
  });

  it('filters materials by category, type, role and creator', async () => {
    const materials: Material[] = [
      {
        id: 'm1',
        title: 'Carisma I',
        description: 'Desc',
        type: 'pdf',
        category: 'carisma',
        target_audience: ['missionario', 'recantiano'],
        created_by: 'u1',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'm2',
        title: 'Virtudes',
        description: 'Desc',
        type: 'video',
        category: 'virtudes',
        target_audience: ['admin'],
        created_by: 'u2',
        created_at: '2026-01-02T00:00:00Z',
      },
    ];
    const core = new MaterialServiceCore(createInMemoryStore(materials).store);

    expect(await core.getMaterialsByCategory('carisma')).toHaveLength(1);
    expect(await core.getMaterialsByType('video')).toHaveLength(1);
    expect(await core.getMaterialsByRole('recantiano')).toHaveLength(1);
    expect(await core.getMaterialsByCreator('u1')).toHaveLength(1);
  });

  it('manages forum topics and posts moderation', async () => {
    const topics: ForumTopic[] = [
      {
        id: 't1',
        title: 'Aviso',
        description: 'Desc',
        created_by: 'u1',
        created_by_name: 'Admin',
        category: 'geral',
        is_pinned: true,
        is_locked: false,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    const posts: ForumPost[] = [
      {
        id: 'fp1',
        topic_id: 't1',
        content: 'Ola',
        created_by: 'u2',
        created_by_name: 'User',
        is_approved: false,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];

    const topicCore = new ForumTopicServiceCore(createInMemoryStore(topics).store);
    const postCore = new ForumPostServiceCore(createInMemoryStore(posts).store);

    expect(await topicCore.getPinnedTopics()).toHaveLength(1);
    expect(await topicCore.getTopicsByCategory('geral')).toHaveLength(1);
    expect(await topicCore.getTopicsByUser('u1')).toHaveLength(1);
    expect((await topicCore.togglePin('t1', false))?.is_pinned).toBe(false);
    expect((await topicCore.toggleLock('t1', true))?.is_locked).toBe(true);

    expect(await postCore.getPostsByTopic('t1')).toHaveLength(1);
    expect(await postCore.getPostsByUser('u2')).toHaveLength(1);
    expect(await postCore.getPendingPosts()).toHaveLength(1);
    expect((await postCore.approvePost('fp1'))?.is_approved).toBe(true);
    await postCore.rejectPost('fp1');
    expect(await postCore.getPostsByTopic('t1')).toHaveLength(0);
  });
});

describe('FormSubmissionServiceCore & AdminEmailConfigServiceCore', () => {
  it('handles submissions lifecycle and admin email configuration', async () => {
    const records: FormSubmission[] = [];
    let recentQuerySince = '';
    let seq = 1;

    const submissionCore = new FormSubmissionServiceCore({
      async create(data) {
        const item = { ...(data as Omit<FormSubmission, 'id'>), id: `sub-${seq++}` };
        records.push(item);
        return item;
      },
      async queryByField(field, value) {
        return records.filter((item) => item[field] === value);
      },
      async update(id, data) {
        const idx = records.findIndex((item) => item.id === id);
        if (idx >= 0) {
          records[idx] = { ...records[idx], ...data };
        }
      },
      async queryRecent(sinceIso, limit) {
        recentQuerySince = sinceIso;
        return records.slice(0, limit);
      },
    });

    const created = await submissionCore.create({
      type: 'contact',
      data: {
        name: 'Maria',
        email: 'maria@example.com',
        subject: 'Ajuda',
        message: 'Mensagem',
      },
      submitted_at: '2026-03-01T10:00:00Z',
      status: 'new',
    });

    expect(created.id).toBe('sub-1');
    expect(await submissionCore.getByType('contact')).toHaveLength(1);
    expect(await submissionCore.getNewSubmissions()).toHaveLength(1);

    await submissionCore.markAsRead('sub-1');
    expect((await submissionCore.getByStatus('read')).length).toBe(1);

    await submissionCore.addNotes('sub-1', 'Respondido por telefone');
    await submissionCore.markAsReplied('sub-1', 'admin-1');
    expect((await submissionCore.getByStatus('replied'))[0]?.replied_by).toBe('admin-1');

    await submissionCore.archive('sub-1');
    expect(await submissionCore.getByStatus('archived')).toHaveLength(1);

    const recent = await submissionCore.getRecentSubmissions(10);
    expect(recent).toHaveLength(1);
    expect(recentQuerySince).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    let savedConfig: AdminEmailConfig | null = null;
    const configCore = new AdminEmailConfigServiceCore({
      get: async () => savedConfig,
      set: async (data) => {
        savedConfig = { ...(savedConfig ?? {}), ...data } as AdminEmailConfig;
      },
    });

    expect(await configCore.getConfig()).toBeNull();
    await configCore.updateConfig({ email: 'contato@recanto.org', notify_on_contact: true }, 'u1');
    expect((await configCore.getConfig())?.updated_by).toBe('u1');
  });
});

describe('EventServiceCore & AppConfigService', () => {
  it('queries events and synchronizes with Google Calendar adapter on server', async () => {
    const events: Event[] = [
      {
        id: 'e1',
        title: 'Terco',
        description: 'Oracao',
        type: 'oracao',
        start: '2026-04-01T18:00:00Z',
        end: '2026-04-01T19:00:00Z',
        target_audience: ['recantiano'],
        is_public: true,
        created_by: 'u1',
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    const mem = createInMemoryStore(events);
    const syncCalls: string[] = [];

    const store: EventServiceStore = {
      ...mem.store,
      queryUpcoming: async () => Array.from(mem.items.values()),
      queryPublic: async () => Array.from(mem.items.values()).filter((e) => e.is_public),
    };

    const enabledConfig: GoogleCalendarConfig = {
      userId: 'u1',
      calendarId: 'primary',
      tokens: {
        access_token: 'a',
        refresh_token: 'r',
        scope: 'calendar',
        token_type: 'Bearer',
        expiry_date: 999999999,
      },
      syncEnabled: true,
    };

    const calendarAdapter: EventCalendarSyncAdapter = {
      getConfig: async () => enabledConfig,
      createEventInGoogle: async (evt) => {
        syncCalls.push(`create:${evt.id}`);
        return 'gcal-100';
      },
      updateEventInGoogle: async (evt) => {
        syncCalls.push(`update:${evt.id}`);
      },
      deleteEventFromGoogle: async (googleId) => {
        syncCalls.push(`delete:${googleId}`);
      },
    };

    const core = new EventServiceCore(
      store,
      async () => calendarAdapter,
      () => true,
      () => new Date('2026-04-01T10:00:00Z'),
    );

    expect(await core.getEventsByType('oracao')).toHaveLength(1);
    expect(await core.getEventsByRole('recantiano')).toHaveLength(1);
    expect(await core.getEventsByPeriod('2026-04-01', '2026-04-30')).toHaveLength(1);
    expect(await core.getUpcomingEvents(5, true)).toHaveLength(1);
    expect(await core.getPublicEvents(5)).toHaveLength(1);

    await core.setPublic('e1', false);
    expect((await mem.store.get('e1'))?.is_public).toBe(false);

    const created = await core.createAndSync(
      {
        id: 'temp',
        title: 'Missa',
        description: 'Desc',
        type: 'celebracao',
        start: '2026-04-05T10:00:00Z',
        end: '2026-04-05T11:00:00Z',
        target_audience: ['admin'],
        is_public: true,
        created_by: 'u1',
        created_at: '2026-04-01T00:00:00Z',
      },
      'u1',
    );
    expect((await mem.store.get(created.id))?.google_calendar_id).toBe('gcal-100');

    await core.updateAndSync(created.id, { title: 'Missa Solene' }, 'u1');
    await core.deleteAndSync(created.id, 'u1');

    expect(syncCalls).toEqual([`create:${created.id}`, `update:${created.id}`, 'delete:gcal-100']);
  });

  it('fetches default or persisted global config and handles update failures in AppConfigService', async () => {
    const okService = new AppConfigService(async () => {
      return {
        ok: true,
        json: async () => ({
          id: 'global',
          dashboard_theme_light: 'custom-light',
          dashboard_theme_dark: 'custom-dark',
          updated_at: '2026-01-01T00:00:00Z',
        }),
      } as Response;
    });
    expect((await okService.getGlobalConfig()).dashboard_theme_light).toBe('custom-light');

    const fallbackService = new AppConfigService(async () => {
      return { ok: false, statusText: 'Not Found' } as Response;
    });
    expect((await fallbackService.getGlobalConfig()).dashboard_theme_light).toBe('recanto-light');
    await expect(
      fallbackService.updateGlobalConfig({ dashboard_theme_dark: 'dark' }),
    ).rejects.toThrow('Failed to update config: Not Found');
  });
});
