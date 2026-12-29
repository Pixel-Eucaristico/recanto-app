import { DirectusHttpClient } from '@/infrastructure/directus/DirectusHttpClient';
import {
  DirectusCaseRunRepository,
  DirectusCaseStudyRepository,
  DirectusCrosswordRepository,
  DirectusFlashcardDeckRepository,
  DirectusFlashcardReviewRepository,
  DirectusHabitLogRepository,
  DirectusHabitRepository,
  DirectusMindMapTemplateRepository,
  DirectusNotificationRepository,
  DirectusPrayerIntentionRepository,
  DirectusPrayerLogRepository,
  DirectusQuizAttemptRepository,
  DirectusQuizRepository,
  DirectusReflectionRepository,
  DirectusStudentMindMapRepository,
  DirectusVideoWatchSessionRepository,
  DirectusWordSearchRepository,
} from '@/infrastructure/directus/activities/DirectusActivityRepositories';
import {
  DirectusBookCategoryRepository,
  DirectusBookChapterRepository,
  DirectusBookCommentRepository,
  DirectusBookHighlightRepository,
  DirectusBookReadingProgressRepository,
  DirectusBookRepository,
  DirectusBookTagRepository,
} from '@/infrastructure/directus/library/DirectusLibraryRepositories';
import {
  DirectusLessonRepository,
  DirectusModuleRepository,
  DirectusProgressRepository,
  DirectusTrackRepository,
  DirectusTrackTypeRepository,
} from '@/infrastructure/directus/formation/DirectusFormationRepositories';
import {
  DirectusAppConfigRepository,
  DirectusCmsMenuRepository,
  DirectusCmsModRepository,
  DirectusCmsPageRepository,
} from '@/infrastructure/directus/cms/DirectusCmsRepositories';
import {
  DirectusCommunityCategoryRepository,
  DirectusCommunityPostRepository,
  DirectusCommunityReplyRepository,
  DirectusPollVoteRepository,
} from '@/infrastructure/directus/community/DirectusCommunityRepositories';
import { DirectusEventRepository } from '@/infrastructure/directus/events/DirectusEventRepository';
import { DirectusContentGrantRepository } from '@/infrastructure/directus/permissions/DirectusContentGrantRepository';
import { DirectusUserRepository } from '@/infrastructure/directus/users/DirectusUserRepository';
import { DirectusAuthRepository } from '@/infrastructure/directus/auth/DirectusAuthRepository';
import { createDirectusBackend } from '@/infrastructure/directus/DirectusBackend';
import { createFirebaseBackend } from '@/infrastructure/firebase/FirebaseBackend';

type StoreMap = Map<string, Map<string, Record<string, unknown>>>;

function createInMemoryDirectusClient() {
  const tables: StoreMap = new Map();
  const ensureTable = (col: string) => {
    let t = tables.get(col);
    if (!t) {
      t = new Map();
      tables.set(col, t);
    }
    return t;
  };

  const makeResp = (status: number, payload: unknown): Response =>
    ({
      ok: status >= 200 && status < 300,
      status,
      text: async () => (payload === undefined ? '' : JSON.stringify(payload)),
    }) as unknown as Response;

  const fetchFn: typeof fetch = async (input, init = {}) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const url = new URL(rawUrl);
    const method = (init.method ?? 'GET').toUpperCase();
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : undefined;

    if (url.pathname === '/users/register' && method === 'POST') {
      return makeResp(200, { data: { ok: true } });
    }
    if (url.pathname === '/auth/login' && method === 'POST') {
      return makeResp(200, {
        data: { access_token: 'tok-login', refresh_token: 'ref-login', expires: 3600 },
      });
    }
    if (url.pathname === '/auth/logout' && method === 'POST') {
      return makeResp(204, undefined);
    }
    if (url.pathname === '/users/me' && method === 'GET') {
      return makeResp(200, {
        data: { id: 'u1', first_name: 'Maria', last_name: 'Silva', email: 'maria@test.com' },
      });
    }

    const parts = url.pathname.split('/').filter(Boolean);
    if (parts[0] === 'items' && parts[1]) {
      const col = parts[1];
      const table = ensureTable(col);

      if (parts[2]) {
        const id = parts[2];
        if (method === 'GET') {
          const item = table.get(id);
          if (!item) return makeResp(404, { errors: [{ message: 'Item not found' }] });
          return makeResp(200, { data: item });
        }
        if (method === 'PATCH') {
          const existing = table.get(id) ?? { id };
          const updated = { ...existing, ...body, id };
          table.set(id, updated);
          return makeResp(200, { data: updated });
        }
        if (method === 'DELETE') {
          table.delete(id);
          return makeResp(204, undefined);
        }
      }

      if (method === 'POST') {
        const id = String(body?.id ?? `id-${table.size + 1}`);
        const created = { ...body, id };
        table.set(id, created);
        return makeResp(200, { data: created });
      }

      if (method === 'GET') {
        let items = Array.from(table.values());
        for (const [key, val] of url.searchParams.entries()) {
          const m = key.match(/^filter\[(.+?)\]\[(.+?)\]$/);
          if (!m) continue;
          const [, field, op] = m;
          items = items.filter((it) => {
            const cur = it[field];
            if (op === '_eq') return String(cur) === val;
            if (op === '_neq') return String(cur) !== val;
            if (op === '_gte') return String(cur ?? '') >= val;
            if (op === '_lte') return String(cur ?? '') <= val;
            if (op === '_lt') return String(cur ?? '') < val;
            if (op === '_gt') return String(cur ?? '') > val;
            return true;
          });
        }
        const sort = url.searchParams.get('sort');
        if (sort) {
          const desc = sort.startsWith('-');
          const field = desc ? sort.slice(1) : sort;
          items.sort((a, b) =>
            desc
              ? String(b[field] ?? '').localeCompare(String(a[field] ?? ''))
              : String(a[field] ?? '').localeCompare(String(b[field] ?? '')),
          );
        }
        const lim = Number(url.searchParams.get('limit') ?? '-1');
        if (lim > 0) items = items.slice(0, lim);
        return makeResp(200, { data: items });
      }
    }

    return makeResp(404, { errors: [{ message: 'Not found' }] });
  };

  const client = new DirectusHttpClient('tok-init', fetchFn, () => 'https://directus.local');
  return { client, ensureTable };
}

describe('Directus Repositories, DirectusBackend & FirebaseBackend', () => {
  it('cobre DirectusActivityRepositories completos em memória', async () => {
    const { client } = createInMemoryDirectusClient();
    const quizRepo = new DirectusQuizRepository(client);
    const qz = await quizRepo.create({
      lesson_id: 'l1',
      title: 'Quiz 1',
      passing_score: 70,
      questions: [],
      created_by: 'u1',
      created_at: '',
    });
    expect((await quizRepo.findById(qz.id))?.title).toBe('Quiz 1');
    expect((await quizRepo.findByLesson('l1'))?.id).toBe(qz.id);
    await quizRepo.remove(qz.id);

    const attemptRepo = new DirectusQuizAttemptRepository(client);
    const att = await attemptRepo.create({
      quiz_id: 'q1',
      user_id: 'u1',
      answers: {},
      score: 100,
      passed: true,
      attempted_at: '2026-01-01',
    } as never);
    expect((await attemptRepo.findById(att.id))?.score).toBe(100);
    expect(await attemptRepo.findByUserAndQuiz('u1', 'q1')).toHaveLength(1);
    expect((await attemptRepo.findLatestPassed('u1', 'q1'))?.id).toBe(att.id);

    const fcDeckRepo = new DirectusFlashcardDeckRepository(client);
    const deck = await fcDeckRepo.create({
      lesson_id: 'l1',
      title: 'Deck',
      cards: [],
      created_by: 'u1',
      created_at: '',
    });
    expect((await fcDeckRepo.findByLesson('l1'))?.id).toBe(deck.id);

    const fcReviewRepo = new DirectusFlashcardReviewRepository(client);
    const rev = await fcReviewRepo.create({
      user_id: 'u1',
      deck_id: 'd1',
      correct: 1,
      total: 1,
      reviewed_at: '2026-01-01',
    } as never);
    expect((await fcReviewRepo.findById(rev.id))?.id).toBe(rev.id);
    expect(await fcReviewRepo.findByUserAndDeck('u1', 'd1')).toHaveLength(1);

    const habitRepo = new DirectusHabitRepository(client);
    await habitRepo.create({
      title: 'Terço',
      source: 'community',
      course_id: 't1',
      lesson_id: 'l1',
      owner_user_id: 'u1',
      order: 1,
      created_by: 'u1',
      created_at: '',
    } as never);
    expect(await habitRepo.listAll()).toHaveLength(1);
    expect(await habitRepo.findCommunity()).toHaveLength(1);
    expect(await habitRepo.findByCourse('t1')).toHaveLength(1);
    expect(await habitRepo.findByLesson('l1')).toHaveLength(1);
    expect(await habitRepo.findByOwner('u1')).toHaveLength(1);

    const habitLogRepo = new DirectusHabitLogRepository(client);
    const logged1 = await habitLogRepo.log('h1', 'u1', '2026-01-01');
    const logged2 = await habitLogRepo.log('h1', 'u1', '2026-01-01');
    expect(logged2.id).toBe(logged1.id);
    expect(await habitLogRepo.checkLogged('h1', 'u1', '2026-01-01')).toBe(true);
    expect(await habitLogRepo.findByUserAndHabit('u1', 'h1')).toHaveLength(1);
    expect(await habitLogRepo.findByUser('u1')).toHaveLength(1);
    await habitLogRepo.unlog('h1', 'u1', '2026-01-01');

    const csRepo = new DirectusCaseStudyRepository(client);
    await csRepo.create({
      lesson_id: 'l1',
      title: 'Caso',
      start_node_id: 'n1',
      nodes: {},
      created_by: 'u1',
      created_at: '',
    });
    expect((await csRepo.findByLesson('l1'))?.title).toBe('Caso');

    const csRunRepo = new DirectusCaseRunRepository(client);
    await csRunRepo.create({
      user_id: 'u1',
      case_id: 'cs1',
      path: ['n1'],
      run_at: '2026-01-01',
    } as never);
    expect(await csRunRepo.findLatest('u1', 'cs1')).not.toBeNull();

    const cwRepo = new DirectusCrosswordRepository(client);
    await cwRepo.saveResult({ user_id: 'u1', puzzle_id: 'cw1', score: 100 } as never);
    expect((await cwRepo.findResult('u1', 'cw1'))?.score).toBe(100);

    const wsRepo = new DirectusWordSearchRepository(client);
    await wsRepo.saveResult({ user_id: 'u1', puzzle_id: 'ws1', score: 100 } as never);
    expect((await wsRepo.findResult('u1', 'ws1'))?.score).toBe(100);

    const mmTplRepo = new DirectusMindMapTemplateRepository(client);
    await mmTplRepo.create({
      lesson_id: 'l1',
      title: 'Mapa',
      nodes: {},
      edges: {},
      positions: {},
      created_by: 'u1',
      created_at: '',
    } as never);
    expect((await mmTplRepo.findByLesson('l1'))?.title).toBe('Mapa');

    const stMapRepo = new DirectusStudentMindMapRepository(client);
    await stMapRepo.create({
      id: 'u1_mm1',
      user_id: 'u1',
      template_id: 'mm1',
      nodes: {},
      edges: {},
      positions: {},
      updated_at: '2026-01-01',
    } as never);
    expect(await stMapRepo.findByUserAndTemplate('u1', 'mm1')).not.toBeNull();
    expect(await stMapRepo.findByUser('u1')).toHaveLength(1);

    const reflRepo = new DirectusReflectionRepository(client);
    await reflRepo.create({
      user_id: 'u1',
      lesson_id: 'l1',
      content: 'Paz',
      status: 'submitted',
      created_at: '2026-01-01',
    } as never);
    expect((await reflRepo.findByUserAndLesson('u1', 'l1'))?.content).toBe('Paz');
    expect(await reflRepo.findByUser('u1')).toHaveLength(1);

    const prayerIntRepo = new DirectusPrayerIntentionRepository(client);
    await prayerIntRepo.create({
      title: 'Pela Igreja',
      created_by: 'u1',
      created_at: '2026-01-01',
    } as never);
    expect(await prayerIntRepo.listRecent(10)).toHaveLength(1);
    expect(await prayerIntRepo.listByUser('u1')).toHaveLength(1);

    const prayerLogRepo = new DirectusPrayerLogRepository(client);
    await prayerLogRepo.create({ user_id: 'u1', intention_id: 'p1', prayed_at: '' } as never);
    expect(await prayerLogRepo.findByUserAndIntention('u1', 'p1')).not.toBeNull();

    const notifRepo = new DirectusNotificationRepository(client);
    const notif = await notifRepo.create({
      user_id: 'u1',
      read: false,
      title: 'Aviso',
      created_at: '2026-01-01',
    } as never);
    expect(await notifRepo.findUnreadByUser('u1')).toHaveLength(1);
    await notifRepo.markAsRead(notif.id);
    expect(await notifRepo.findUnreadByUser('u1')).toHaveLength(0);

    const videoRepo = new DirectusVideoWatchSessionRepository(client);
    await videoRepo.create({
      user_id: 'u1',
      lesson_id: 'l1',
      started_at: '2026-01-01',
    } as never);
    expect(await videoRepo.findByUserAndLesson('u1', 'l1')).not.toBeNull();
    expect(await videoRepo.findByUser('u1')).toHaveLength(1);
  });

  it('cobre DirectusLibraryRepositories, DirectusFormationRepositories, CMS, Community, Events, Grants & Auth', async () => {
    const { client } = createInMemoryDirectusClient();

    // Library
    const bookRepo = new DirectusBookRepository(client);
    const b1 = await bookRepo.create({
      title: 'Filoteia',
      is_published: true,
      category_ids: ['c1'],
      tags: ['devocao'],
      required_roles: [],
      source_hash: 'h1',
      source_identifier: 'id1',
      isbn: '978',
      duplicate_key: 'dk1',
      spoiler_mode: 'open',
      created_by: 'u1',
      created_at: '',
    } as never);
    expect(await bookRepo.listPublished()).toHaveLength(1);
    expect(await bookRepo.findByCategory('c1')).toHaveLength(1);
    expect(await bookRepo.findByIds([])).toEqual([]);
    expect(await bookRepo.findByIds([b1.id])).toHaveLength(1);
    expect(await bookRepo.findBySourceHash('h1')).toHaveLength(1);
    expect(await bookRepo.findBySourceIdentifier('id1')).toHaveLength(1);
    expect(await bookRepo.findByIsbn('978')).toHaveLength(1);
    expect(await bookRepo.findByDuplicateKey('dk1')).toHaveLength(1);

    const catRepo = new DirectusBookCategoryRepository(client);
    await catRepo.create({ name: 'Espiritualidade', slug: 'esp', order: 0, created_at: '' });
    expect(await catRepo.listAll()).toHaveLength(1);

    const chapRepo = new DirectusBookChapterRepository(client);
    const ch = await chapRepo.upsert({
      id: '',
      book_id: b1.id,
      order: 1,
      title: 'Cap 1',
      blocks: [],
      created_at: '',
    });
    await chapRepo.upsert({ ...ch, title: 'Cap 1 v2' });
    expect((await chapRepo.get(ch.id))?.title).toBe('Cap 1 v2');
    expect((await chapRepo.get(b1.id, 1))?.id).toBe(ch.id);
    await chapRepo.delete(b1.id, 1);
    await chapRepo.upsert({
      id: '',
      book_id: b1.id,
      order: 2,
      title: 'Cap 2',
      blocks: [],
      created_at: '',
    });
    await chapRepo.deleteAllByBook(b1.id);

    const progRepo = new DirectusBookReadingProgressRepository(client);
    await progRepo.upsert({
      user_id: 'u1',
      book_id: b1.id,
      last_chapter_order: 1,
      percent: 10,
      updated_at: '',
    });
    await progRepo.updateHighlightCount('u1', b1.id, 1);
    await progRepo.updateNotesCount('u1', b1.id, 1);
    expect((await progRepo.get('u1', b1.id))?.highlights_count).toBe(1);
    expect(await progRepo.findByUser('u1')).toHaveLength(1);

    const hlRepo = new DirectusBookHighlightRepository(client);
    const hl = await hlRepo.add('u1', b1.id, '1:1', 'yellow', 'Deus', 1);
    expect(await hlRepo.findByUserAndBook('u1', b1.id)).toHaveLength(1);
    expect(await hlRepo.findByUser('u1')).toHaveLength(1);
    await hlRepo.remove(hl.id);

    const cmRepo = new DirectusBookCommentRepository(client);
    const cm = await cmRepo.add('u1', b1.id, '1:1', 'Nota');
    await cmRepo.update(cm.id, 'Nota 2');
    await cmRepo.update(cm.id, { text: 'Nota 3' });
    expect(await cmRepo.findByUserAndBook('u1', b1.id)).toHaveLength(1);
    expect(await cmRepo.findByUser('u1')).toHaveLength(1);
    await cmRepo.remove(cm.id);

    const tagRepo = new DirectusBookTagRepository(client);
    const tg = await tagRepo.add('u1', b1.id, 1, 'Graça', 'blue', '1:1');
    await tagRepo.update(tg.id, 'Fé', 'green');
    await tagRepo.update(tg.id, { text: 'Esperança' });
    expect(await tagRepo.findByUserAndBook('u1', b1.id)).toHaveLength(1);
    await tagRepo.remove(tg.id);

    // Formation
    const ttRepo = new DirectusTrackTypeRepository(client);
    const tt = await ttRepo.create({
      slug: 'discipulado',
      label: 'Discipulado',
      order: 1,
      created_at: '',
    });
    expect((await ttRepo.findById(tt.id))?.slug).toBe('discipulado');
    expect(await ttRepo.findAll()).toHaveLength(1);
    await ttRepo.remove(tt.id);

    const trRepo = new DirectusTrackRepository(client);
    const tr = await trRepo.create({
      title: 'Trilha',
      description: '',
      type: 'formation',
      is_published: true,
      required_roles: ['recantiano'],
      formator_ids: ['u1'],
      module_ids: [],
      order: 0,
      created_at: '',
    } as never);
    expect(await trRepo.findAll()).toHaveLength(1);
    expect(await trRepo.findById(tr.id)).not.toBeNull();
    expect(await trRepo.findByRole('admin')).toHaveLength(1);
    expect(await trRepo.findByRole('recantiano')).toHaveLength(1);
    expect(await trRepo.findByFormator('u1')).toHaveLength(1);
    await trRepo.updateModuleOrder(tr.id, ['m1']);

    const modRepo = new DirectusModuleRepository(client);
    const mod = await modRepo.create({
      track_id: tr.id,
      title: 'Mod 1',
      description: '',
      lesson_ids: [],
      order: 0,
      created_at: '',
    });
    expect(await modRepo.findByTrack(tr.id)).toHaveLength(1);
    expect(await modRepo.findByIds([mod.id])).toHaveLength(1);
    await modRepo.updateLessonOrder(mod.id, ['l1']);

    const lesRepo = new DirectusLessonRepository(client);
    const les = await lesRepo.create({
      module_id: mod.id,
      title: 'Aula 1',
      description: '',
      order: 0,
      video_url: '',
      video_duration_seconds: 0,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: false,
      requires_quiz: false,
      requires_forum_post: false,
      material_ids: [],
      highlight_quotes: [],
      created_at: '',
    });
    expect(await lesRepo.findByModule(mod.id)).toHaveLength(1);
    expect(await lesRepo.findByIds([les.id])).toHaveLength(1);
    await lesRepo.remove(les.id);
    await modRepo.remove(mod.id);
    await trRepo.remove(tr.id);

    const fpRepo = new DirectusProgressRepository(client);
    await fpRepo.getOrCreate('u1', 'l1', 'm1', 't1');
    await fpRepo.upsert('u1', 'l1', { status: 'completed' });
    expect((await fpRepo.findByUserAndLesson('u1', 'l1'))?.status).toBe('completed');
    expect(await fpRepo.findByUserAndTrack('u1', 't1')).toHaveLength(1);
    expect(await fpRepo.findByUser('u1')).toHaveLength(1);
    expect(await fpRepo.findByTracks(['t1'])).toHaveLength(1);

    // CMS, Community, Events, Grants, Auth & Backends
    const cmsPageRepo = new DirectusCmsPageRepository(client);
    const page = await cmsPageRepo.create({
      title: 'Home',
      slug: '/',
      description: '',
      blocks: [],
      is_published: true,
      show_in_menu: true,
      menu_order: 0,
      created_at: '',
    } as never);
    expect(await cmsPageRepo.getAll()).toHaveLength(1);
    expect(await cmsPageRepo.listPublic()).toHaveLength(1);
    expect(await cmsPageRepo.getMenuPages()).toHaveLength(1);
    expect(await cmsPageRepo.slugExists('/', 'other')).toBe(true);
    expect(await cmsPageRepo.slugExists('/', page.id)).toBe(false);

    const cmsModRepo = new DirectusCmsModRepository(client);
    await cmsModRepo.create({ id: 'hero', category: 'hero', title: 'Hero' } as never);
    expect(await cmsModRepo.getActive()).toHaveLength(1);
    expect(await cmsModRepo.listByCategory('hero')).toHaveLength(1);
    expect(await cmsModRepo.getByModId('hero')).not.toBeNull();

    const cmsMenuRepo = new DirectusCmsMenuRepository(client);
    await cmsMenuRepo.initializeFromDefault([{ title: 'Início', url: '/' }]);
    await cmsMenuRepo.publish();
    await cmsMenuRepo.unpublish();
    expect((await cmsMenuRepo.get())?.is_published).toBe(false);

    const appConfigRepo = new DirectusAppConfigRepository(client);
    expect((await appConfigRepo.getGlobalConfig())?.dashboard_theme_light).toBe('recanto-light');
    await appConfigRepo.updateGlobalConfig({ dashboard_theme_dark: 'dark' });
    expect((await appConfigRepo.getGlobalConfig())?.dashboard_theme_dark).toBe('dark');

    const commCatRepo = new DirectusCommunityCategoryRepository(client);
    await commCatRepo.create({ name: 'Geral', slug: 'geral', order: 0, created_at: '' } as never);
    expect(await commCatRepo.listAll()).toHaveLength(1);

    const postRepo = new DirectusCommunityPostRepository(client);
    await postRepo.create({
      kind: 'forum',
      visibility: { scope: 'lesson', track_id: 't1', lesson_id: 'l1' },
      created_by: 'u1',
      created_at: '2026-01-01',
    } as never);
    expect(await postRepo.findGlobal()).toHaveLength(0);
    expect(await postRepo.findByLesson('t1', 'l1')).toHaveLength(1);
    expect((await postRepo.findByUserPaginated('u1', 1)).items).toHaveLength(1);

    const replyRepo = new DirectusCommunityReplyRepository(client);
    await replyRepo.create({
      post_id: 'p1',
      created_by: 'u1',
      created_at: '2026-01-01',
    } as never);
    expect(await replyRepo.findByPost('p1')).toHaveLength(1);
    expect((await replyRepo.findByUserPaginated('u1', 1)).items).toHaveLength(1);

    const voteRepo = new DirectusPollVoteRepository(client);
    const vote = await voteRepo.castVote('poll1', 'u1', 'opt1');
    expect(vote.option_id).toBe('opt1');

    const eventRepo = new DirectusEventRepository(client);
    const ev = await eventRepo.createAndSync({
      id: '',
      title: 'Vigília',
      type: 'oracao',
      start: '2099-01-01T10:00:00.000Z',
      is_public: true,
      target_audience: ['recantiano'],
    } as never);
    expect(await eventRepo.getEventsByType('oracao')).toHaveLength(1);
    expect(await eventRepo.getEventsByRole('recantiano')).toHaveLength(1);
    expect(await eventRepo.getEventsByPeriod('2098-01-01', '2100-01-01')).toHaveLength(1);
    expect(await eventRepo.getUpcomingEvents(5, true)).toHaveLength(1);
    expect(await eventRepo.getPublicEvents(5)).toHaveLength(1);
    await eventRepo.setPublic(ev.id, false);
    await eventRepo.updateAndSync(ev.id, { title: 'Vigília 2' });
    await eventRepo.deleteAndSync(ev.id);

    const grantRepo = new DirectusContentGrantRepository(client);
    const g = await grantRepo.create({
      user_id: 'u1',
      content_type: 'book',
      content_id: 'b1',
      granted_by: 'admin',
      created_at: '',
    } as never);
    expect(await grantRepo.findByUser('u1')).toHaveLength(1);
    expect(await grantRepo.findByContent('book', 'b1')).toHaveLength(1);
    expect(await grantRepo.findUserGrant('u1', 'book', 'b1')).not.toBeNull();
    await grantRepo.revoke(g.id);

    const userRepo = new DirectusUserRepository(client);
    await userRepo.create({
      id: 'u1',
      name: 'Maria',
      email: 'maria@test.com',
      role: 'recantiano',
    } as never);
    const authRepo = new DirectusAuthRepository(client, userRepo);
    const regUser = await authRepo.register(
      'maria@test.com',
      '123456',
      'Maria Silva',
      'recantiano',
    );
    expect(regUser.name).toBe('Maria Silva');
    await authRepo.updateProfilePicture('u1', 'https://img/a.png');
    await expect(authRepo.linkGoogleAccount()).rejects.toThrow();
    await expect(authRepo.createLocalPassword()).rejects.toThrow();
    await authRepo.logout();

    const directusBackend = createDirectusBackend();
    expect(directusBackend.provider).toBe('directus');
    expect(() =>
      (directusBackend.media.registry as { get: (id: string) => unknown }).get('x'),
    ).toThrow(/Directus backend ainda nao implementa/);

    const firebaseBackend = createFirebaseBackend();
    expect(firebaseBackend.provider).toBe('firebase');
    expect(firebaseBackend.cms.pages).toBeDefined();
    expect(firebaseBackend.activities.quiz).toBeDefined();
  });
});
