import type { TrackEnrollmentRequest } from '@/domain/enrollment/types';
import type { Book } from '@/domain/library/types';
import type { Notification } from '@/domain/notifications/types';
import { ContentGrantRepositoryCore } from '@/infrastructure/content-access/ContentGrantRepository.core';
import { DirectusHttpClient } from '@/infrastructure/directus/DirectusHttpClient';
import { DirectusRepository } from '@/infrastructure/directus/DirectusRepository';
import { DirectusUserRepository } from '@/infrastructure/directus/users/DirectusUserRepository';
import { TrackEnrollmentRepositoryCore } from '@/infrastructure/enrollment/TrackEnrollmentRepository.core';
import {
  BookRepositoryCore,
  deserializeBookDoc,
} from '@/infrastructure/library/BookRepository.core';
import { NotificationRepositoryCore } from '@/infrastructure/notifications/NotificationRepository.core';
import type { ContentGrant } from '@/shared/types/content-access';

describe('DirectusHttpClient, DirectusRepository & DirectusUserRepository', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('DirectusHttpClient manages tokens, headers, 204 responses and API errors', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const client = new DirectusHttpClient(
      undefined,
      async (url, init) => {
        calls.push({ url: String(url), init });
        if (String(url).endsWith('/empty')) {
          return { status: 204, ok: true, text: async () => '' } as unknown as Response;
        }
        if (String(url).endsWith('/fail')) {
          return {
            status: 400,
            ok: false,
            text: async () => JSON.stringify({ errors: [{ message: 'Bad field' }] }),
          } as unknown as Response;
        }
        return {
          status: 200,
          ok: true,
          text: async () => JSON.stringify({ data: { ok: true } }),
        } as unknown as Response;
      },
      () => 'https://cms.recanto.org/',
    );

    expect(client.hasSession()).toBe(false);
    client.setTokens({ access_token: 'tok-1', refresh_token: 'ref-1' });
    expect(client.hasSession()).toBe(true);
    expect(client.getRefreshToken()).toBe('ref-1');

    const res = await client.request<{ ok: boolean }>('/items/test');
    expect(res).toEqual({ ok: true });
    expect(calls[0].url).toBe('https://cms.recanto.org/items/test');
    expect((calls[0].init?.headers as Record<string, string>).Authorization).toBe('Bearer tok-1');

    expect(await client.request('/empty')).toBeUndefined();
    await expect(client.request('/fail')).rejects.toThrow('Bad field');

    client.clearTokens();
    expect(client.hasSession()).toBe(false);
  });

  it('DirectusRepository and DirectusUserRepository execute CRUD, filters and relations', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const client = new DirectusHttpClient(
      'tok',
      async (url, init) => {
        const u = String(url);
        const method = init?.method ?? 'GET';
        calls.push({ url: u, method, body: init?.body ? String(init.body) : undefined });

        if (method === 'GET' && u.includes('/items/notes/missing')) {
          return {
            status: 404,
            ok: false,
            text: async () => JSON.stringify({ error: { message: 'Record not found' } }),
          } as unknown as Response;
        }
        if (method === 'GET' && u.includes('filter%5Bemail%5D')) {
          return {
            status: 200,
            ok: true,
            text: async () =>
              JSON.stringify({ data: [{ id: 'u1', email: 'a@b.com', filho_recantiano_id: 'u2' }] }),
          } as unknown as Response;
        }
        if (method === 'GET' && u.endsWith('/items/app_users/u2')) {
          return {
            status: 200,
            ok: true,
            text: async () => JSON.stringify({ data: { id: 'u2', name: 'Filho' } }),
          } as unknown as Response;
        }
        if (method === 'DELETE') {
          return { status: 204, ok: true, text: async () => '' } as unknown as Response;
        }
        return {
          status: 200,
          ok: true,
          text: async () =>
            JSON.stringify({
              data: method === 'GET' && u.includes('limit=') ? [] : { id: 'id-1' },
            }),
        } as unknown as Response;
      },
      () => 'https://cms.recanto.org',
    );

    const repo = new DirectusRepository<{ id: string; title: string; created_at?: string }>(
      'notes',
      client,
    );
    await repo.create({ title: 'Nota 1' });
    expect(calls[0].method).toBe('POST');
    expect(await repo.get('missing')).toBeNull();
    await repo.list('title', 'desc');
    expect(calls.some((c) => c.url.includes('sort=-title'))).toBe(true);
    await repo.update('n1', { title: 'Atualizada' });
    await repo.delete('n1');

    const userRepo = new DirectusUserRepository(client);
    const byEmail = await userRepo.getUserByEmail('a@b.com');
    expect(byEmail?.id).toBe('u1');
    await userRepo.getUsersByRole('missionario');
    await userRepo.getRecantianosByMissionario('m1');
    expect(await userRepo.getFilhoRecantiano('u2')).toBeNull();
    await userRepo.updateRole('u1', 'admin');
    await userRepo.vincularRecantianoAMissionario('u2', 'm1');
    await userRepo.vincularPaiAFilho('u1', 'u2');
  });
});

describe('Infrastructure repository cores', () => {
  it('TrackEnrollmentRepositoryCore batches >30 tracks and sorts results', async () => {
    const requestedBatches: number[] = [];
    const enrollments: TrackEnrollmentRequest[] = [
      {
        id: 'e1',
        user_id: 'u1',
        user_name: 'Maria',
        track_id: 't1',
        track_title: 'Trilha 1',
        status: 'pending',
        requested_at: '2026-02-01T00:00:00Z',
      },
      {
        id: 'e2',
        user_id: 'u1',
        user_name: 'Maria',
        track_id: 't1',
        track_title: 'Trilha 1',
        status: 'approved',
        requested_at: '2026-03-01T00:00:00Z',
      },
    ];

    const core = new TrackEnrollmentRepositoryCore({
      queryByFilters: async (filters) => {
        const trackIn = filters.find((f) => f.field === 'track_id' && f.operator === 'in');
        if (trackIn && Array.isArray(trackIn.value)) {
          requestedBatches.push(trackIn.value.length);
        }
        return enrollments;
      },
    });

    const latest = await core.findByUserAndTrack('u1', 't1');
    expect(latest?.id).toBe('e2');

    expect(await core.findPendingByTracks([])).toEqual([]);
    const trackIds = Array.from({ length: 35 }, (_, i) => `t${i + 1}`);
    const pending = await core.findPendingByTracks(trackIds);
    expect(requestedBatches).toEqual([30, 5]);
    expect(pending[0].id).toBe('e1');

    expect(await core.findApprovedByTracks([])).toEqual([]);
    expect((await core.findApprovedByTracks(['t1'])).length).toBeGreaterThan(0);
    expect(await core.findByUser('u1')).toHaveLength(2);
  });

  it('BookRepositoryCore normalizes docs and filters/sorts library queries', async () => {
    const deserialized = deserializeBookDoc('b1', { title: 'Imitacao de Cristo' });
    expect(deserialized.required_roles).toEqual([]);
    expect(deserialized.age_rating).toBe('L');

    const books: Book[] = [
      {
        id: 'b2',
        title: 'Zacarias',
        category_ids: ['cat1'],
        tags: [],
        is_published: true,
        spoiler_mode: 'open',
        required_roles: [],
        age_rating: 'L',
        created_by: 'u1',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'b1',
        title: 'Agape',
        category_ids: ['cat1'],
        tags: [],
        is_published: true,
        spoiler_mode: 'open',
        required_roles: ['admin'],
        age_rating: '12',
        created_by: 'u1',
        created_at: '2026-01-01T00:00:00Z',
      },
    ];

    const core = new BookRepositoryCore({
      get: async (id) => books.find((b) => b.id === id) ?? null,
      list: async () => books,
      queryByFilters: async () => books,
    });

    expect((await core.listPublished()).map((b) => b.id)).toEqual(['b1', 'b2']);
    expect((await core.listAll()).map((b) => b.id)).toEqual(['b1', 'b2']);
    expect(await core.findByCategory('cat1')).toHaveLength(2);
    expect((await core.findByIds(['b1', 'missing'])).map((b) => b.id)).toEqual(['b1']);
    expect(await core.findByIds([])).toEqual([]);
    expect(await core.findBySourceHash('h')).toHaveLength(2);
    expect(await core.findBySourceIdentifier('id')).toHaveLength(2);
    expect(await core.findByIsbn('123')).toHaveLength(2);
    expect(await core.findByDuplicateKey('k')).toHaveLength(2);
  });

  it('NotificationRepositoryCore & ContentGrantRepositoryCore handle reads and filters', async () => {
    const notifications: Notification[] = [
      {
        id: 'n1',
        user_id: 'u1',
        kind: 'generic',
        title: 'Aviso',
        read: false,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    const updatedIds: string[] = [];

    const notifCore = new NotificationRepositoryCore({
      queryByFilters: async () => notifications,
      update: async (id, data) => {
        updatedIds.push(id);
        return { ...notifications[0], ...data };
      },
    });
    expect(await notifCore.findByUser('u1')).toHaveLength(1);
    await notifCore.markAllRead('u1');
    expect(updatedIds).toEqual(['n1']);

    const grants: ContentGrant[] = [
      {
        id: 'g1',
        user_id: 'u1',
        content_id: 'b1',
        content_type: 'book',
        granted_at: '2026-01-01T00:00:00Z',
        granted_by: 'admin-1',
      },
    ];
    const grantCore = new ContentGrantRepositoryCore({
      queryByFilters: async () => grants,
    });
    expect(await grantCore.listForUser('u1', 'book')).toHaveLength(1);
    expect(await grantCore.listForContent('b1', 'book')).toHaveLength(1);
    expect((await grantCore.findOne('u1', 'b1', 'book'))?.id).toBe('g1');
  });
});
