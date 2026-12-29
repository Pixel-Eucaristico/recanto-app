import {
  BaseRepository,
  type BaseRepositoryOps,
  type QueryFilter,
} from '@/shared/firebase/BaseRepository';
import { FirebaseProgressRepository } from '@/infrastructure/formation/ProgressRepository';
import { CommunityPostRepository } from '@/infrastructure/community/CommunityPostRepository';
import { CommunityReplyRepository } from '@/infrastructure/community/CommunityReplyRepository';
import { CommunityCategoryRepository } from '@/infrastructure/community/CommunityCategoryRepository';
import { PollVoteRepository } from '@/infrastructure/community/PollVoteRepository';
import { BookChapterRepository } from '@/infrastructure/library/BookChapterRepository';
import { BookReadingProgressRepository } from '@/infrastructure/library/BookReadingProgressRepository';
import { BookRepository } from '@/infrastructure/library/BookRepository';
import { BookCategoryRepository } from '@/infrastructure/library/BookCategoryRepository';
import { BookCommentRepository } from '@/infrastructure/library/BookCommentRepository';
import { BookHighlightRepository } from '@/infrastructure/library/BookHighlightRepository';
import { BookTagRepository } from '@/infrastructure/library/BookTagRepository';
import { HabitLogRepository } from '@/infrastructure/habits/HabitLogRepository';
import { HabitRepository } from '@/infrastructure/habits/HabitRepository';
import { VideoWatchSessionRepository } from '@/infrastructure/video-player/VideoWatchSessionRepository';
import { FirebaseTrackRepository } from '@/infrastructure/formation/TrackRepository';
import { FirebaseTrackTypeRepository } from '@/infrastructure/formation/TrackTypeRepository';
import { FirebaseModuleRepository } from '@/infrastructure/formation/ModuleRepository';
import { FirebaseLessonRepository } from '@/infrastructure/formation/LessonRepository';
import { ContentVersionRepository } from '@/infrastructure/content-versions/ContentVersionRepository';
import { ContentGrantRepository } from '@/infrastructure/content-access/ContentGrantRepository';
import { TrackEnrollmentRepository } from '@/infrastructure/enrollment/TrackEnrollmentRepository';
import { FirebaseReflectionRepository } from '@/infrastructure/spiritual-notebook/ReflectionRepository';
import { NotificationRepository } from '@/infrastructure/notifications/NotificationRepository';
import {
  FirebaseCrosswordRepository,
  FirebaseCrosswordResultRepository,
} from '@/infrastructure/crossword/CrosswordRepository';
import { FirebaseCaseStudyRepository } from '@/infrastructure/case-studies/CaseStudyRepository';
import { FirebaseCaseRunRepository } from '@/infrastructure/case-studies/CaseRunRepository';
import { FirebaseFlashcardDeckRepository } from '@/infrastructure/flashcards/FlashcardDeckRepository';
import { FirebaseFlashcardReviewRepository } from '@/infrastructure/flashcards/FlashcardReviewRepository';
import { FirebaseMindMapTemplateRepository } from '@/infrastructure/mind-maps/MindMapTemplateRepository';
import { FirebaseStudentMindMapRepository } from '@/infrastructure/mind-maps/StudentMindMapRepository';
import {
  PrayerIntentionRepository,
  PrayerLogRepository,
} from '@/infrastructure/prayer/PrayerRepository';
import { FirebaseQuizRepository } from '@/infrastructure/quiz/QuizRepository';
import { FirebaseAttemptRepository } from '@/infrastructure/quiz/AttemptRepository';
import {
  FirebaseWordSearchRepository,
  FirebaseWordSearchResultRepository,
} from '@/infrastructure/word-search/WordSearchRepository';
import { FirebaseMediaRegistryRepository } from '@/infrastructure/media/MediaRegistryRepository';
import { DirectusAuthRepository } from '@/infrastructure/directus/auth/DirectusAuthRepository';
import { DirectusUserRepository } from '@/infrastructure/directus/users/DirectusUserRepository';
import type { DirectusHttpClient } from '@/infrastructure/directus/DirectusHttpClient';
import { createFirebaseBackend } from '@/infrastructure/firebase/FirebaseBackend';
import type {
  BookChapter,
  BookReadingProgress,
  BookTag,
  BookComment,
  BookHighlight,
} from '@/domain/library/types';
import type { HabitLog } from '@/domain/habits/types';
import type { PollVote } from '@/domain/community/types';
import type { VideoWatchSession } from '@/domain/video-player/types';

function readNested(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

function createMemoryRepoOps() {
  const store = new Map<string, Map<string, Record<string, unknown>>>();
  let seq = 0;

  const getCol = (name: string) => {
    let col = store.get(name);
    if (!col) {
      col = new Map();
      store.set(name, col);
    }
    return col;
  };

  const matchFilter = (data: Record<string, unknown>, f: QueryFilter) => {
    const val = readNested(data, f.field);
    if (f.operator === '==') return val === f.value;
    if (f.operator === '<') return String(val ?? '') < String(f.value ?? '');
    if (f.operator === '>=') return String(val ?? '') >= String(f.value ?? '');
    if (f.operator === 'array-contains') return Array.isArray(val) && val.includes(f.value);
    if (f.operator === 'in') return Array.isArray(f.value) && f.value.includes(val);
    return true;
  };

  const ops: BaseRepositoryOps = {
    create: async (colName, payload) => {
      const id = `r-${++seq}`;
      getCol(colName).set(id, { ...payload, id });
      return id;
    },
    get: async (colName, id) => {
      const found = getCol(colName).get(id);
      return found ? { ...found } : null;
    },
    list: async (colName, orderByField, direction = 'asc') => {
      const items = Array.from(getCol(colName).entries()).map(([id, data]) => ({
        id,
        data: { ...data },
      }));
      if (orderByField) {
        items.sort((a, b) => {
          const av = String(a.data[orderByField] ?? '');
          const bv = String(b.data[orderByField] ?? '');
          return direction === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      return items;
    },
    update: async (colName, id, payload) => {
      const cur = getCol(colName).get(id) ?? {};
      getCol(colName).set(id, { ...cur, ...payload, id });
    },
    delete: async (colName, id) => {
      getCol(colName).delete(id);
    },
    queryByFilters: async (colName, filters, opts) => {
      let items = Array.from(getCol(colName).entries())
        .filter(([, data]) => filters.every((f) => matchFilter(data, f)))
        .map(([id, data]) => ({ id, data: { ...data } }));
      if (opts?.orderByField) {
        const f = opts.orderByField;
        const dir = opts.direction ?? 'asc';
        items.sort((a, b) => {
          const av = String(a.data[f] ?? '');
          const bv = String(b.data[f] ?? '');
          return dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      if (opts?.limitCount) items = items.slice(0, opts.limitCount);
      return items;
    },
    onSnapshot: (colName, cb, filters = []) => {
      const items = Array.from(getCol(colName).entries())
        .filter(([, data]) => filters.every((f) => matchFilter(data, f)))
        .map(([id, data]) => ({ id, data: { ...data } }));
      cb(items);
      return () => {};
    },
  };

  return { ops, store };
}

describe('Wave 8 — Infrastructure Repositories DI Coverage', () => {
  it('BaseRepository e todos os repositórios que estendem BaseRepository operam em memória', async () => {
    const { ops } = createMemoryRepoOps();

    const generic = new BaseRepository<{ id: string; title: string; order: number }>('gen', ops);
    const g1 = await generic.create({ title: 'A', order: 1 });
    expect((await generic.get(g1.id))?.title).toBe('A');
    expect(await generic.get('missing')).toBeNull();
    expect(await generic.list('order', 'asc')).toHaveLength(1);
    await generic.update(g1.id, { title: 'A2' });
    const snapSeen: number[] = [];
    const unsub = generic.onSnapshot((items) => snapSeen.push(items.length));
    unsub();
    expect(snapSeen).toEqual([1]);
    await generic.delete(g1.id);

    const trackTypeRepo = new FirebaseTrackTypeRepository(ops);
    const tt = await trackTypeRepo.create({
      slug: 'prep',
      label: 'Prep',
      order: 1,
      created_at: '',
    });
    expect((await trackTypeRepo.findById(tt.id))?.slug).toBe('prep');
    expect(await trackTypeRepo.findAll()).toHaveLength(1);
    await trackTypeRepo.update(tt.id, { label: 'Prep 2' });
    await trackTypeRepo.remove(tt.id);

    const trackRepo = new FirebaseTrackRepository(ops);
    const tr = await trackRepo.create({
      title: 'T1',
      description: '',
      type: 'formation',
      is_published: true,
      required_roles: ['recantiano'],
      formator_ids: ['f1'],
      module_ids: [],
      age_rating: 'L',
      order: 1,
      created_at: '',
    });
    expect(await trackRepo.findAll()).toHaveLength(1);
    expect((await trackRepo.findById(tr.id))?.id).toBe(tr.id);
    expect(await trackRepo.findPublished()).toHaveLength(1);
    expect(await trackRepo.findByRole('admin')).toHaveLength(1);
    expect(await trackRepo.findByRole('recantiano')).toHaveLength(1);
    expect(await trackRepo.findByFormator('f1')).toHaveLength(1);
    await trackRepo.updateModuleOrder(tr.id, ['m1']);
    await trackRepo.remove(tr.id);

    const modRepo = new FirebaseModuleRepository(ops);
    const m = await modRepo.create({
      track_id: tr.id,
      title: 'M1',
      description: '',
      order: 1,
      lesson_ids: [],
      created_at: '',
    });
    expect((await modRepo.findById(m.id))?.title).toBe('M1');
    expect(await modRepo.findByTrack(tr.id)).toHaveLength(1);
    expect(await modRepo.findByIds([m.id])).toHaveLength(1);
    expect(await modRepo.findByIds([])).toEqual([]);
    await modRepo.updateLessonOrder(m.id, ['l1']);
    await modRepo.remove(m.id);

    const lesRepo = new FirebaseLessonRepository(ops);
    const ls = await lesRepo.create({
      module_id: m.id,
      title: 'L1',
      description: '',
      order: 1,
      video_url: '',
      video_duration_seconds: 0,
      min_watch_percent: 0,
      unlock_after_hours: 0,
      requires_reflection: false,
      requires_quiz: false,
      requires_forum_post: false,
      material_ids: [],
      highlight_quotes: [],
      created_at: '',
    });
    expect((await lesRepo.findById(ls.id))?.id).toBe(ls.id);
    expect(await lesRepo.findByModule(m.id)).toHaveLength(1);
    expect(await lesRepo.findByIds([ls.id])).toHaveLength(1);
    expect(await lesRepo.findByIds([])).toEqual([]);
    await lesRepo.update(ls.id, { title: 'L2' });
    await lesRepo.remove(ls.id);

    const postRepo = new CommunityPostRepository(ops);
    const pGlobal = await postRepo.create({
      kind: 'forum',
      title: 'Global',
      body: 'Corpo',
      visibility: { scope: 'global' },
      created_by: 'u1',
      created_by_name: 'Ana',
      created_at: '2026-01-01T10:00:00Z',
    });
    await postRepo.create({
      kind: 'forum',
      title: 'Mod',
      body: 'B',
      visibility: { scope: 'module', track_id: 't1', module_id: 'm1' },
      created_by: 'u1',
      created_by_name: 'Ana',
      created_at: '2026-01-02T10:00:00Z',
    });
    await postRepo.create({
      kind: 'forum',
      title: 'Les',
      body: 'B',
      visibility: { scope: 'lesson', track_id: 't1', lesson_id: 'l1' },
      created_by: 'u1',
      created_by_name: 'Ana',
      created_at: '2026-01-03T10:00:00Z',
    });
    await postRepo.create({
      kind: 'forum',
      title: 'Trk',
      body: 'B',
      visibility: { scope: 'track', track_id: 't1' },
      created_by: 'u1',
      created_by_name: 'Ana',
      created_at: '2026-01-04T10:00:00Z',
    });
    expect(await postRepo.findGlobal()).toHaveLength(1);
    expect(await postRepo.findByModule('t1', 'm1')).toHaveLength(1);
    expect(await postRepo.findByLesson('t1', 'l1')).toHaveLength(1);
    expect(await postRepo.findByTrack('t1')).toHaveLength(1);
    expect(await postRepo.findByIds([])).toEqual([]);
    expect(await postRepo.findByIds([pGlobal.id])).toHaveLength(1);
    expect(await postRepo.findByTrackIds([])).toEqual([]);
    expect(await postRepo.findByTrackIds(['t1'])).toHaveLength(3);
    expect(await postRepo.findByTrackIds(['t1', 't2'], { limitCount: 2 })).toHaveLength(2);
    expect(await postRepo.findAll()).toHaveLength(4);
    expect(await postRepo.findByUser('u1')).toHaveLength(4);
    const pg1 = await postRepo.findByUserPaginated('u1', 2, null);
    expect(pg1.items).toHaveLength(2);
    const pg2 = await postRepo.findByUserPaginated('u1', 2, pg1.nextCursor);
    expect(pg2.items.length).toBeGreaterThanOrEqual(1);

    const repRepo = new CommunityReplyRepository(ops);
    await repRepo.create({
      post_id: pGlobal.id,
      body: 'Amém',
      created_by: 'u1',
      created_by_name: 'Ana',
      created_at: '2026-01-01T10:00:00Z',
    });
    expect(await repRepo.findByPost(pGlobal.id)).toHaveLength(1);
    expect(await repRepo.findByUser('u1')).toHaveLength(1);
    expect((await repRepo.findByUserPaginated('u1', 1, '2027-01-01')).items).toHaveLength(1);

    const comCatRepo = new CommunityCategoryRepository(ops);
    await comCatRepo.create({
      slug: 'g',
      name: 'Geral',
      order: 0,
      created_by: 'u1',
      created_at: '',
    });
    expect(await comCatRepo.listAll()).toHaveLength(1);

    const bookRepo = new BookRepository(ops);
    const bk = await bookRepo.create({
      title: 'Livro',
      category_ids: ['cat1'],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      source_hash: 'h1',
      source_identifier: 'id1',
      isbn: '123',
      duplicate_key: 'dup1',
      created_by: 'u1',
      created_at: '',
    });
    expect(await bookRepo.listPublished()).toHaveLength(1);
    expect(await bookRepo.listAll()).toHaveLength(1);
    expect(await bookRepo.findByCategory('cat1')).toHaveLength(1);
    expect(await bookRepo.findByIds([bk.id])).toHaveLength(1);
    expect(await bookRepo.findBySourceHash('h1')).toHaveLength(1);
    expect(await bookRepo.findBySourceIdentifier('id1')).toHaveLength(1);
    expect(await bookRepo.findByIsbn('123')).toHaveLength(1);
    expect(await bookRepo.findByDuplicateKey('dup1')).toHaveLength(1);

    const bCatRepo = new BookCategoryRepository(ops);
    await bCatRepo.create({ name: 'Espiritualidade', slug: 'esp', order: 0, created_at: '' });
    expect(await bCatRepo.listAll()).toHaveLength(1);

    const cvRepo = new ContentVersionRepository(ops);
    await cvRepo.create({
      target_collection: 'spiritual_reflections',
      target_id: 'ref1',
      user_id: 'u1',
      content: 'v1',
      version_number: 1,
      created_at: '2026-01-01',
    } as never);
    expect(await cvRepo.findByTarget('spiritual_reflections', 'ref1')).toHaveLength(1);
    expect(await cvRepo.findByUser('u1')).toHaveLength(1);
    expect(await cvRepo.findByTargets('spiritual_reflections', ['ref1', 'ref2'])).toHaveLength(1);
    expect(await cvRepo.findByTargets('spiritual_reflections', [])).toEqual([]);

    const grantRepo = new ContentGrantRepository(ops);
    await grantRepo.create({
      user_id: 'u1',
      content_id: bk.id,
      content_type: 'book',
      granted_by: 'adm',
      created_at: '',
    } as never);
    expect(await grantRepo.listForUser('u1', 'book')).toHaveLength(1);
    expect(await grantRepo.listForContent(bk.id, 'book')).toHaveLength(1);
    expect(await grantRepo.findOne('u1', bk.id, 'book')).toBeTruthy();

    const enrRepo = new TrackEnrollmentRepository(ops);
    await enrRepo.create({
      user_id: 'u1',
      track_id: 't1',
      status: 'pending',
      requested_at: '2026-01-01',
    } as never);
    expect(await enrRepo.findByUserAndTrack('u1', 't1')).toBeTruthy();
    expect(await enrRepo.findPendingByTracks(['t1'])).toHaveLength(1);
    expect(await enrRepo.findApprovedByTracks(['t1'])).toHaveLength(0);
    expect(await enrRepo.findByUser('u1')).toHaveLength(1);

    const refRepo = new FirebaseReflectionRepository(ops);
    const rf = await refRepo.create({
      user_id: 'u1',
      lesson_id: 'l1',
      track_id: 't1',
      module_id: 'm1',
      lesson_title: 'L1',
      module_title: 'M1',
      track_title: 'T1',
      content: 'Texto',
      status: 'submitted',
      created_at: '2026-01-01',
    } as never);
    expect((await refRepo.findById(rf.id))?.id).toBe(rf.id);
    expect(await refRepo.findByUser('u1')).toHaveLength(1);
    expect(await refRepo.findByLesson('u1', 'l1')).toBeTruthy();
    expect(await refRepo.findByTracks(['t1'])).toHaveLength(1);
    expect(await refRepo.findByTracksAndStatus(['t1'], 'submitted')).toHaveLength(1);
    await refRepo.remove(rf.id);

    const notifRepo = new NotificationRepository(ops);
    const n1 = await notifRepo.create({
      user_id: 'u1',
      kind: 'generic',
      title: 'Oi',
      read: false,
      created_at: '2026-01-01',
    } as never);
    expect(await notifRepo.findByUser('u1')).toHaveLength(1);
    expect(await notifRepo.findUnreadByUser('u1')).toHaveLength(1);
    await notifRepo.markRead(n1.id);
    await notifRepo.markAllRead('u1');

    const habRepo = new HabitRepository(ops);
    await habRepo.create({
      title: 'Terço',
      order: 0,
      source: 'community',
      course_id: 'c1',
      lesson_id: 'l1',
      owner_user_id: 'u1',
      created_at: '',
    } as never);
    expect(await habRepo.listAll()).toHaveLength(1);
    expect(await habRepo.findCommunity()).toHaveLength(1);
    expect(await habRepo.findByCourse('c1')).toHaveLength(1);
    expect(await habRepo.findByLesson('l1')).toHaveLength(1);
    expect(await habRepo.findByOwner('u1')).toHaveLength(1);
    expect(await habRepo.findBySource('community')).toHaveLength(1);

    const cwRepo = new FirebaseCrosswordRepository(ops);
    const cw = await cwRepo.create({ lesson_id: 'l1', title: 'CW' } as never);
    expect(await cwRepo.findById(cw.id)).toBeTruthy();
    expect(await cwRepo.findByLesson('l1')).toBeTruthy();
    await cwRepo.remove(cw.id);
    const cwResRepo = new FirebaseCrosswordResultRepository(ops);
    await cwResRepo.create({ user_id: 'u1', puzzle_id: 'p1', completed_at: '2026-01-01' } as never);
    expect(await cwResRepo.findByUserAndPuzzle('u1', 'p1')).toHaveLength(1);
    expect(await cwResRepo.findByUser('u1')).toHaveLength(1);

    const csRepo = new FirebaseCaseStudyRepository(ops);
    const cs = await csRepo.create({ lesson_id: 'l1', title: 'CS' } as never);
    expect(await csRepo.findById(cs.id)).toBeTruthy();
    expect(await csRepo.findByLesson('l1')).toBeTruthy();
    const csRunRepo = new FirebaseCaseRunRepository(ops);
    const run = await csRunRepo.create({
      user_id: 'u1',
      case_id: 'c1',
      run_at: '2026-01-01',
    } as never);
    expect(await csRunRepo.findById(run.id)).toBeTruthy();
    expect(await csRunRepo.findByUserAndCase('u1', 'c1')).toHaveLength(1);

    const fdRepo = new FirebaseFlashcardDeckRepository(ops);
    const fd = await fdRepo.create({ lesson_id: 'l1', title: 'Deck' } as never);
    expect(await fdRepo.findById(fd.id)).toBeTruthy();
    expect(await fdRepo.findByLesson('l1')).toBeTruthy();
    const frRepo = new FirebaseFlashcardReviewRepository(ops);
    const fr = await frRepo.create({
      user_id: 'u1',
      deck_id: 'd1',
      reviewed_at: '2026-01-01',
    } as never);
    expect(await frRepo.findById(fr.id)).toBeTruthy();
    expect(await frRepo.findByUserAndDeck('u1', 'd1')).toHaveLength(1);

    const mmRepo = new FirebaseMindMapTemplateRepository(ops);
    const mm = await mmRepo.create({ lesson_id: 'l1', title: 'MM' } as never);
    expect(await mmRepo.findById(mm.id)).toBeTruthy();
    expect(await mmRepo.findByLesson('l1')).toBeTruthy();

    const piRepo = new PrayerIntentionRepository(ops);
    await piRepo.create({ created_by: 'u1', title: 'Paz', created_at: '2026-01-01' } as never);
    expect(await piRepo.listRecent(5)).toHaveLength(1);
    expect(await piRepo.listByUser('u1')).toHaveLength(1);
    const plRepo = new PrayerLogRepository(ops);
    await plRepo.create({ user_id: 'u1', intention_id: 'i1' } as never);
    expect(await plRepo.findByUserAndIntention('u1', 'i1')).toBeTruthy();

    const qzRepo = new FirebaseQuizRepository(ops);
    const qz = await qzRepo.create({ lesson_id: 'l1', title: 'Q' } as never);
    expect(await qzRepo.findById(qz.id)).toBeTruthy();
    expect(await qzRepo.findByLesson('l1')).toBeTruthy();
    await qzRepo.remove(qz.id);
    const attRepo = new FirebaseAttemptRepository(ops);
    const att = await attRepo.create({
      user_id: 'u1',
      quiz_id: 'q1',
      passed: true,
      attempted_at: '2026-01-01',
    } as never);
    expect(await attRepo.findById(att.id)).toBeTruthy();
    expect(await attRepo.findByUserAndQuiz('u1', 'q1')).toHaveLength(1);
    expect(await attRepo.findByUser('u1')).toHaveLength(1);
    expect(await attRepo.findLatestPassed('u1', 'q1')).toBeTruthy();

    const wsRepo = new FirebaseWordSearchRepository(ops);
    const ws = await wsRepo.create({ lesson_id: 'l1', title: 'WS' } as never);
    expect(await wsRepo.findById(ws.id)).toBeTruthy();
    expect(await wsRepo.findByLesson('l1')).toBeTruthy();
    await wsRepo.remove(ws.id);
    const wsrRepo = new FirebaseWordSearchResultRepository(ops);
    await wsrRepo.create({ user_id: 'u1', puzzle_id: 'p1', completed_at: '2026-01-01' } as never);
    expect(await wsrRepo.findByUserAndPuzzle('u1', 'p1')).toHaveLength(1);

    const medRepo = new FirebaseMediaRegistryRepository(ops);
    await medRepo.create({
      hash: 'hh',
      name: 'Foto.png',
      created_at: '2026-01-01',
    } as never);
    expect(await medRepo.findByHash('hh')).toBeTruthy();
    expect(await medRepo.findRecent(5)).toHaveLength(1);
    expect(await medRepo.searchByName('foto')).toHaveLength(1);
  });

  it('repositórios standalone (Progress, Chapter, ReadingProgress, HabitLog, PollVote, VideoWatch, Annotations, DirectusAuth, FirebaseBackend)', async () => {
    // ProgressRepository
    const progMap = new Map<string, Record<string, unknown>>();
    const progRepo = new FirebaseProgressRepository({
      get: async (id) => progMap.get(id) ?? null,
      findByField: async (f, v) =>
        Array.from(progMap.entries())
          .filter(([, d]) => d[f] === v)
          .map(([id, data]) => ({ id, data })),
      findByUserAndTrack: async (u, t) =>
        Array.from(progMap.entries())
          .filter(([, d]) => d.user_id === u && d.track_id === t)
          .map(([id, data]) => ({ id, data })),
      findByTrackIn: async (batch) =>
        Array.from(progMap.entries())
          .filter(([, d]) => batch.includes(String(d.track_id)))
          .map(([id, data]) => ({ id, data })),
      update: async (id, p) => {
        if (!progMap.has(id)) throw new Error('missing');
        progMap.set(id, { ...progMap.get(id)!, ...p });
      },
      set: async (id, p) => {
        progMap.set(id, p);
      },
      subscribe: (id, cb) => {
        const cur = progMap.get(id);
        cb(cur ? { id, data: cur } : null);
        return () => {};
      },
    });
    expect(await progRepo.findByUserAndLesson('u1', 'l1')).toBeNull();
    const createdProg = await progRepo.getOrCreate('u1', 'l1', 'm1', 't1');
    expect(createdProg.lesson_id).toBe('l1');
    await progRepo.upsert('u1', 'l1', { status: 'completed' });
    await progRepo.upsert('u1', 'l2', { status: 'in_progress', track_id: 't1' });
    expect(await progRepo.findByUserAndTrack('u1', 't1')).toHaveLength(2);
    expect(await progRepo.findByUser('u1')).toHaveLength(2);
    expect(await progRepo.findByTrack('t1')).toHaveLength(2);
    expect(await progRepo.findByTracks([])).toEqual([]);
    const manyTracks = Array.from({ length: 35 }, (_, i) => (i === 0 ? 't1' : `tx-${i}`));
    expect(await progRepo.findByTracks(manyTracks)).toHaveLength(2);
    const subVals: Array<string | null> = [];
    const uProg = progRepo.subscribe('u1', 'l1', (p) => subVals.push(p?.lesson_id ?? null));
    const uProgMiss = progRepo.subscribe('u1', 'missing', (p) =>
      subVals.push(p?.lesson_id ?? null),
    );
    uProg();
    uProgMiss();
    expect(subVals).toEqual(['l1', null]);

    // BookChapterRepository
    const chapMap = new Map<string, Record<string, unknown>>();
    let chSeq = 0;
    const chRepo = new BookChapterRepository({
      get: async (id) => (chapMap.get(id) as Omit<BookChapter, 'id'> | undefined) ?? null,
      set: async (id, payload, merge) => {
        chapMap.set(id, merge ? { ...(chapMap.get(id) ?? {}), ...payload } : payload);
      },
      add: async (payload) => {
        const id = `ch-${++chSeq}`;
        chapMap.set(id, payload);
        return id;
      },
      findByBook: async (bookId) =>
        Array.from(chapMap.entries())
          .filter(([, d]) => d.book_id === bookId)
          .map(([id, d]) => ({ id, ...(d as Omit<BookChapter, 'id'>) })),
      findIdsByBookAndOrder: async (bookId, order) =>
        Array.from(chapMap.entries())
          .filter(([, d]) => d.book_id === bookId && d.order === order)
          .map(([id]) => id),
      findIdsByBook: async (bookId) =>
        Array.from(chapMap.entries())
          .filter(([, d]) => d.book_id === bookId)
          .map(([id]) => id),
      deleteById: async (id) => {
        chapMap.delete(id);
      },
    });
    const newCh = await chRepo.upsert({
      id: '',
      book_id: 'b1',
      title: 'Cap 1',
      order: 1,
      blocks: [],
      created_at: '',
    });
    await chRepo.upsert({ ...newCh, title: 'Cap 1 editado' });
    await chRepo.upsert({
      id: 'b1_0002',
      book_id: 'b1',
      title: 'Cap 2',
      order: 2,
      blocks: [],
      created_at: '',
    });
    expect((await chRepo.get('b1', 2))?.title).toBe('Cap 2');
    expect(await chRepo.get('b1', 99)).toBeNull();
    expect(await chRepo.findByBook('b1')).toHaveLength(2);
    await chRepo.delete('b1', 2);
    await chRepo.delete('b1', 1);
    await chRepo.deleteById('nonexistent');
    await chRepo.deleteAllByBook('b1');
    expect(await chRepo.findByBook('b1')).toEqual([]);

    // BookReadingProgressRepository
    const rpMap = new Map<string, Record<string, unknown>>();
    const rpRepo = new BookReadingProgressRepository({
      get: async (id) => rpMap.get(id) ?? null,
      findByUser: async (u) =>
        Array.from(rpMap.entries())
          .filter(([, d]) => d.user_id === u)
          .map(([id, data]) => ({ id, data })),
      setMerge: async (id, data) => {
        rpMap.set(id, { ...(rpMap.get(id) ?? {}), ...data });
      },
      incrementField: async (id, field, delta) => {
        const cur = rpMap.get(id) ?? {};
        rpMap.set(id, { ...cur, [field]: Number(cur[field] ?? 0) + delta });
      },
    });
    expect(await rpRepo.get('u1', 'b1')).toBeNull();
    const rp = await rpRepo.upsert({
      user_id: 'u1',
      book_id: 'b1',
      last_chapter_order: 1,
      percent: 25,
      book_title: 'Filoteia',
      book_cover_url: 'https://cover.png',
      completed_at: '2026-01-01',
      last_bookmark_at: '2026-01-01',
      updated_at: '',
    } as Omit<BookReadingProgress, 'id'>);
    expect(rp.percent).toBe(25);
    expect(await rpRepo.findByUser('u1')).toHaveLength(1);
    await rpRepo.updateHighlightCount('u1', 'b1', 1);
    await rpRepo.updateNotesCount('u1', 'b1', 1);

    // HabitLogRepository
    const hlMap = new Map<string, HabitLog>();
    const hlRepo = new HabitLogRepository({
      set: async (id, payload) => {
        hlMap.set(id, { id, ...(payload as Omit<HabitLog, 'id'>) });
      },
      delete: async (id) => {
        hlMap.delete(id);
      },
      findByUserAndHabit: async (u, h) =>
        Array.from(hlMap.values()).filter((x) => x.user_id === u && x.habit_id === h),
      findByUser: async (u) => Array.from(hlMap.values()).filter((x) => x.user_id === u),
      exists: async (id) => hlMap.has(id),
    });
    await hlRepo.log('h1', 'u1', '2026-05-01');
    expect(await hlRepo.checkLogged('h1', 'u1', '2026-05-01')).toBe(true);
    expect(await hlRepo.findByUserAndHabit('u1', 'h1')).toHaveLength(1);
    expect(await hlRepo.findByUser('u1')).toHaveLength(1);
    await hlRepo.unlog('h1', 'u1', '2026-05-01');

    // PollVoteRepository
    const pvMap = new Map<string, PollVote>();
    const pvRepo = new PollVoteRepository({
      set: async (id, payload) => {
        pvMap.set(id, { id, ...(payload as Omit<PollVote, 'id'>) });
      },
      get: async (id) => pvMap.get(id) ?? null,
      listByPoll: async (p) => Array.from(pvMap.values()).filter((v) => v.poll_id === p),
      subscribeToPoll: (p, cb) => {
        cb(Array.from(pvMap.values()).filter((v) => v.poll_id === p));
        return () => {};
      },
    });
    await pvRepo.castVote('poll1', 'u1', 'opt1');
    expect((await pvRepo.findByUser('poll1', 'u1'))?.option_id).toBe('opt1');
    expect(await pvRepo.listByPoll('poll1')).toHaveLength(1);
    const unsubPv = pvRepo.subscribeToPoll('poll1', () => {});
    unsubPv();

    // VideoWatchSessionRepository
    const vwsMap = new Map<string, VideoWatchSession>();
    let vwSeq = 0;
    const vwsRepo = new VideoWatchSessionRepository({
      add: async (payload) => {
        const id = `vw-${++vwSeq}`;
        vwsMap.set(id, { id, ...(payload as Omit<VideoWatchSession, 'id'>) });
        return id;
      },
      update: async (id, p) => {
        const cur = vwsMap.get(id)!;
        vwsMap.set(id, { ...cur, ...p });
      },
      findByUserAndLesson: async (u, l) =>
        Array.from(vwsMap.values()).filter((s) => s.user_id === u && s.lesson_id === l),
      findByUser: async (u) => Array.from(vwsMap.values()).filter((s) => s.user_id === u),
      countByUserAndLesson: async (u, l) =>
        Array.from(vwsMap.values()).filter((s) => s.user_id === u && s.lesson_id === l).length,
    });
    const session = await vwsRepo.start({
      user_id: 'u1',
      lesson_id: 'l1',
      video_id: 'v1',
      started_at: '2026-01-01',
      seconds_watched: 0,
      max_position_seconds: 0,
      video_duration_seconds: 120,
    } as never);
    await vwsRepo.update(session.id, { seconds_watched: 30 });
    await vwsRepo.end(session.id, { max_position_seconds: 100, seconds_watched: 90 });
    expect(await vwsRepo.findByUserAndLesson('u1', 'l1')).toHaveLength(1);
    expect(await vwsRepo.findByUser('u1')).toHaveLength(1);
    expect(await vwsRepo.countByUserAndLesson('u1', 'l1')).toBe(1);

    // BookComment, BookHighlight, BookTag, StudentMindMap
    const cMap = new Map<string, BookComment>();
    const bcRepo = new BookCommentRepository({
      add: async (d) => {
        cMap.set('c1', { id: 'c1', ...d });
        return 'c1';
      },
      update: async () => {},
      remove: async (id) => {
        cMap.delete(id);
      },
      findByUserAndBook: async () => Array.from(cMap.values()),
      findByUser: async () => Array.from(cMap.values()),
    });
    const c1 = await bcRepo.add('u1', 'b1', '1:1', 'Nota');
    await bcRepo.update(c1.id, 'Editada');
    expect(await bcRepo.findByUserAndBook('u1', 'b1')).toHaveLength(1);
    expect(await bcRepo.findByUser('u1')).toHaveLength(1);
    await bcRepo.remove(c1.id);

    const hMap = new Map<string, BookHighlight>();
    const bhRepo = new BookHighlightRepository({
      add: async (d) => {
        hMap.set('h1', { id: 'h1', ...d });
        return 'h1';
      },
      remove: async (id) => {
        hMap.delete(id);
      },
      findByUserAndBook: async () => Array.from(hMap.values()),
      findByUser: async () => Array.from(hMap.values()),
    });
    const h1 = await bhRepo.add('u1', 'b1', '1:1', 'yellow', 'Texto', 2);
    expect(await bhRepo.findByUserAndBook('u1', 'b1')).toHaveLength(1);
    expect(await bhRepo.findByUser('u1')).toHaveLength(1);
    await bhRepo.remove(h1.id);

    const tMap = new Map<string, BookTag>();
    const btRepo = new BookTagRepository({
      add: async (d) => {
        tMap.set('t1', { id: 't1', ...d });
        return 't1';
      },
      update: async () => {},
      remove: async (id) => {
        tMap.delete(id);
      },
      findByUserAndBook: async () => Array.from(tMap.values()),
    });
    const bt1 = await btRepo.add('u1', 'b1', 1, 'Fé', 'blue', '1:1');
    await btRepo.update(bt1.id, 'Esperança', 'green');
    expect(await btRepo.findByUserAndBook('u1', 'b1')).toHaveLength(1);
    await btRepo.remove(bt1.id);

    const smmMap = new Map<string, Record<string, unknown>>();
    const smmRepo = new FirebaseStudentMindMapRepository({
      get: async (id) => smmMap.get(id) ?? null,
      setMerge: async (id, p) => {
        smmMap.set(id, p);
      },
    });
    expect(await smmRepo.findByUserAndTemplate('u1', 'tpl1')).toBeNull();
    await smmRepo.upsert({
      user_id: 'u1',
      template_id: 'tpl1',
      nodes: [],
      edges: [],
      updated_at: '',
    } as never);
    expect(await smmRepo.findByUserAndTemplate('u1', 'tpl1')).toBeTruthy();

    // DirectusAuthRepository
    let hasSess = false;
    let refreshTok: string | null = 'ref-1';
    const dClient = {
      request: async (path: string) => {
        if (path === '/auth/login') return { access_token: 'acc', refresh_token: 'ref-1' };
        if (path === '/users/me') return { id: 'du1', first_name: 'Ana', email: 'ana@recanto.org' };
        return {};
      },
      setTokens: () => {
        hasSess = true;
      },
      getRefreshToken: () => refreshTok,
      clearTokens: () => {
        hasSess = false;
        refreshTok = null;
      },
      hasSession: () => hasSess,
    } as unknown as DirectusHttpClient;

    const dUsers = new Map<string, Record<string, unknown>>();
    const dUserClient = {
      request: async (path: string, init?: RequestInit) => {
        if (path.startsWith('/items/app_users/')) {
          const id = path.split('/').pop()!;
          if (init?.method === 'PATCH') {
            const body = JSON.parse(String(init.body));
            dUsers.set(id, { ...(dUsers.get(id) ?? {}), ...body, id });
            return dUsers.get(id);
          }
          const found = dUsers.get(id);
          if (!found) throw new Error('Item not found');
          return found;
        }
        if (path === '/items/app_users' && init?.method === 'POST') {
          const body = JSON.parse(String(init.body));
          const created = { ...body, id: 'du1' };
          dUsers.set('du1', created);
          return created;
        }
        return [];
      },
    } as unknown as DirectusHttpClient;

    const dUserRepo = new DirectusUserRepository(dUserClient);
    const dAuthRepo = new DirectusAuthRepository(dClient, dUserRepo);
    expect(await dAuthRepo.getCurrentUser()).toBeNull();
    const regUser = await dAuthRepo.register('ana@recanto.org', '123456', 'Ana Silva');
    expect(regUser.email).toBe('ana@recanto.org');
    await dAuthRepo.updateProfilePicture('du1', 'https://cdn/av.png');
    const unsubD = dAuthRepo.onAuthStateChange(() => {});
    unsubD();
    await dAuthRepo.logout();
    await expect(dAuthRepo.loginWithProvider('google')).rejects.toThrow();
    await expect(dAuthRepo.linkGoogleAccount()).rejects.toThrow();
    await expect(dAuthRepo.createLocalPassword()).rejects.toThrow();

    // FirebaseBackend shape
    const backend = createFirebaseBackend();
    expect(backend.provider).toBe('firebase');
    expect(typeof backend.cms.pages.getMenuPages).toBe('function');
    await expect(backend.cms.menu.delete('main_menu')).rejects.toThrow();
  });
});
