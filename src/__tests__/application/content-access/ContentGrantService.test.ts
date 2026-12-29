import {
  ContentGrantService,
  type ContentGrantRepo,
} from '@/application/content-access/ContentGrantService.core';
import type { ContentGrant, ContentType } from '@/shared/types/content-access';

function makeInMemoryGrantRepo(): ContentGrantRepo {
  const items: ContentGrant[] = [];
  let seq = 1;
  return {
    async listForUser(userId: string, contentType: ContentType) {
      return items.filter((g) => g.user_id === userId && g.content_type === contentType);
    },
    async listForContent(contentId: string, contentType: ContentType) {
      return items.filter((g) => g.content_id === contentId && g.content_type === contentType);
    },
    async findOne(userId: string, contentId: string, contentType: ContentType) {
      return (
        items.find(
          (g) =>
            g.user_id === userId && g.content_id === contentId && g.content_type === contentType,
        ) ?? null
      );
    },
    async create(data) {
      const created: ContentGrant = { id: `g-${seq++}`, ...data };
      items.push(created);
      return created;
    },
    async delete(id: string) {
      const idx = items.findIndex((g) => g.id === id);
      if (idx >= 0) items.splice(idx, 1);
    },
  };
}

describe('application/content-access/ContentGrantService', () => {
  it('grants idempotently, lists user/content grants, revokes, and syncs exact user sets', async () => {
    const repo = makeInMemoryGrantRepo();
    const svc = new ContentGrantService(repo);

    const g1 = await svc.grant('u1', 'book-1', 'book', 'admin-1');
    const g1Dup = await svc.grant('u1', 'book-1', 'book', 'admin-1');
    expect(g1Dup.id).toBe(g1.id);

    await svc.grant('u2', 'book-1', 'book', 'admin-1');
    await svc.grant('u1', 'track-1', 'track', 'admin-1');

    expect((await svc.listForUser('u1', 'book')).map((g) => g.content_id)).toEqual(['book-1']);
    expect(await svc.listGrantedContentIds('u1', 'book')).toEqual(new Set(['book-1']));
    expect((await svc.listForContent('book-1', 'book')).map((g) => g.user_id)).toEqual([
      'u1',
      'u2',
    ]);

    // syncGrants: keeps u2, removes u1, adds u3
    await svc.syncGrants('book-1', 'book', ['u2', 'u3'], 'admin-2');
    const synced = await svc.listForContent('book-1', 'book');
    expect(synced.map((g) => g.user_id).sort()).toEqual(['u2', 'u3']);

    const u2Grant = synced.find((g) => g.user_id === 'u2')!;
    expect(u2Grant.granted_by).toBe('admin-1'); // unchanged grant preserved

    await svc.revoke(u2Grant.id);
    expect((await svc.listForContent('book-1', 'book')).map((g) => g.user_id)).toEqual(['u3']);
  });
});
