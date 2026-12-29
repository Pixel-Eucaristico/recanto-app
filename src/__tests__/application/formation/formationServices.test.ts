import {
  ContentVersionService,
  type ContentVersionRepo,
} from '@/application/content-versions/ContentVersionService.core';
import { TrackEnrollmentService } from '@/application/enrollment/TrackEnrollmentService.core';
import {
  FormationAdminService,
  type FormationAdminServiceDeps,
} from '@/application/formation/FormationAdminService.core';
import { FormatorService } from '@/application/formation/FormatorService.core';
import { ProgressService } from '@/application/formation/ProgressService.core';
import { LessonPageService } from '@/application/lesson/LessonPageService.core';
import type { ContentVersion } from '@/domain/content-versions/types';
import type { TrackEnrollmentRequest } from '@/domain/enrollment/types';
import type {
  FormationLesson,
  FormationModule,
  FormationTrack,
  FormationTrackType,
  LessonProgress,
} from '@/domain/formation/types';
import type { NotifyInput } from '@/application/notifications/NotificationService.core';
import type { FirebaseUser } from '@/types/firebase-entities';

describe('application/content-versions/ContentVersionService', () => {
  it('records and queries content versions by target, targets, user, and id', async () => {
    const store: ContentVersion[] = [];
    let seq = 1;
    const repo: ContentVersionRepo = {
      async create(data) {
        const v: ContentVersion = { id: `cv-${seq++}`, ...data };
        store.push(v);
        return v;
      },
      async findByTarget(col, id) {
        return store.filter((v) => v.target_collection === col && v.target_id === id);
      },
      async findByUser(userId, limit = 200) {
        return store.filter((v) => v.user_id === userId).slice(0, limit);
      },
      async findByTargets(col, ids) {
        return store.filter((v) => v.target_collection === col && ids.includes(v.target_id));
      },
      async get(id) {
        return store.find((v) => v.id === id) ?? null;
      },
    };
    const svc = new ContentVersionService(repo);
    const v1 = await svc.record({
      target_collection: 'spiritual_reflections',
      target_id: 'r1',
      plugin_kind: 'reflection',
      user_id: 'u1',
      track_id: 't1',
      payload: { content: 'abc' },
    });
    expect(await svc.listByTarget('spiritual_reflections', 'r1')).toHaveLength(1);
    expect(await svc.listByUser('u1')).toHaveLength(1);
    expect(await svc.listByTargets('spiritual_reflections', ['r1', 'r2'])).toHaveLength(1);
    expect((await svc.getById(v1.id))?.id).toBe(v1.id);
  });
});

describe('application/enrollment/TrackEnrollmentService', () => {
  it('handles idempotent requests, formator/admin fan-out, approve/reject, prerequisites, and pending lists', async () => {
    const enrollments: TrackEnrollmentRequest[] = [];
    const tracks: FormationTrack[] = [
      {
        id: 't1',
        title: 'Trilha 1',
        description: '',
        type: 'vocacional',
        required_roles: ['recantiano'],
        order: 1,
        is_published: true,
        module_ids: [],
        requires_formator_approval: true,
        requires_track_ids: ['t-prereq'],
        formator_ids: ['form-1', 'u1'],
        age_rating: 'L',
        created_at: '2026-01-01',
      },
      {
        id: 't-prereq',
        title: 'Base',
        description: '',
        type: 'pre',
        required_roles: ['recantiano'],
        order: 0,
        is_published: true,
        module_ids: [],
        requires_formator_approval: false,
        age_rating: 'L',
        created_at: '2026-01-01',
      },
    ];
    const progresses: LessonProgress[] = [];
    const notifications: Array<{ to: string[]; title: string }> = [];
    let seq = 1;

    const svc = new TrackEnrollmentService({
      enrollments: {
        async findByUserAndTrack(userId, trackId) {
          return enrollments.find((e) => e.user_id === userId && e.track_id === trackId) ?? null;
        },
        async create(data) {
          const item: TrackEnrollmentRequest = { id: `req-${seq++}`, ...data };
          enrollments.push(item);
          return item;
        },
        async update(id, data) {
          const idx = enrollments.findIndex((e) => e.id === id);
          if (idx < 0) return null;
          enrollments[idx] = { ...enrollments[idx], ...data };
          return enrollments[idx];
        },
        async findPendingByTracks(trackIds) {
          return enrollments.filter((e) => e.status === 'pending' && trackIds.includes(e.track_id));
        },
      },
      tracks: {
        async findById(id) {
          return tracks.find((t) => t.id === id) ?? null;
        },
        async findAll() {
          return tracks;
        },
        async findByFormator(userId) {
          return tracks.filter((t) => (t.formator_ids ?? []).includes(userId));
        },
      },
      progress: {
        async findByUser(userId) {
          return progresses.filter((p) => p.user_id === userId);
        },
      },
      getUser: async (uid) => ({ id: uid, name: `User ${uid}` }),
      getUsersByRole: async () => [{ id: 'admin-1' }],
      notify: async (input) => {
        notifications.push({ to: [input.user_id], title: input.title });
      },
      notifyMany: async (userIds, payload) => {
        notifications.push({ to: userIds, title: payload.title });
      },
    });

    const req1 = await svc.request('u1', 't1', 'Quero entrar');
    const req1Dup = await svc.request('u1', 't1');
    expect(req1Dup.id).toBe(req1.id);
    // Excluded u1 from recipients
    expect(notifications[0].to.sort()).toEqual(['admin-1', 'form-1']);

    expect((await svc.getRequestStatus('u1', 't1'))?.id).toBe(req1.id);
    expect(await svc.isApproved('u1', tracks[1])).toBe(true);
    expect(await svc.isApproved('u1', tracks[0])).toBe(false);
    expect(await svc.listPendingForFormator('form-1', false)).toHaveLength(1);
    expect(await svc.listPendingForFormator('other-formator', false)).toHaveLength(0);
    expect(await svc.listPendingForFormator('admin-1', true)).toHaveLength(1);

    await svc.approve(req1.id, 'form-1', 'Bem-vindo');
    expect(await svc.isApproved('u1', tracks[0])).toBe(true);

    const req2 = await svc.request('u2', 't1');
    await svc.reject(req2.id, 'form-1', 'Depois');
    expect(await svc.isApproved('u2', tracks[0])).toBe(false);

    // Prerequisites check
    expect(await svc.hasPrerequisitesMet('u1', tracks[1])).toBe(true);
    expect(await svc.hasPrerequisitesMet('u1', tracks[0])).toBe(false);
    progresses.push({
      id: 'p1',
      user_id: 'u1',
      lesson_id: 'l1',
      module_id: 'm1',
      track_id: 't-prereq',
      status: 'in_progress',
      video_watch_percent: 50,
      video_watch_seconds: 10,
      video_last_position_seconds: 10,
      reflection_submitted: false,
      quiz_passed: false,
      forum_post_made: false,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    });
    expect(await svc.hasPrerequisitesMet('u1', tracks[0])).toBe(false);
    progresses[0].status = 'completed';
    expect(await svc.hasPrerequisitesMet('u1', tracks[0])).toBe(true);
  });
});

describe('application/formation/ProgressService & FormatorService', () => {
  it('updates video/activity progress and notifies formators upon completion', async () => {
    const store = new Map<string, LessonProgress>();
    const notified: Array<{ to: string[]; payload: Omit<NotifyInput, 'user_id'> }> = [];

    const svc = new ProgressService(
      {
        async getOrCreate(userId, lessonId, moduleId, trackId) {
          const key = `${userId}_${lessonId}`;
          const existing = store.get(key);
          if (existing) return existing;
          const created: LessonProgress = {
            id: key,
            user_id: userId,
            lesson_id: lessonId,
            module_id: moduleId,
            track_id: trackId,
            status: 'in_progress',
            video_watch_percent: 0,
            video_watch_seconds: 0,
            video_last_position_seconds: 0,
            reflection_submitted: false,
            quiz_passed: false,
            forum_post_made: false,
            created_at: '2026-01-01',
            updated_at: '2026-01-01',
          };
          store.set(key, created);
          return created;
        },
        async upsert(userId, lessonId, patch) {
          const key = `${userId}_${lessonId}`;
          const cur = store.get(key)!;
          const next = { ...cur, ...patch };
          store.set(key, next);
          return next;
        },
        async findByUser() {
          return [];
        },
        async findByUserAndTrack() {
          return [];
        },
        async findByUserAndLesson() {
          return null;
        },
        subscribe() {
          return () => {};
        },
      },
      {
        tracks: {
          async findById() {
            return {
              id: 't1',
              title: 'Trilha 1',
              formator_ids: ['form-1', 'u1'],
            } as FormationTrack;
          },
        },
        lessons: {
          async findById() {
            return { id: 'l1', title: 'Aula 1' } as FormationLesson;
          },
        },
        getUser: async () => ({ name: 'Pedro' }),
        notifyMany: async (to, payload) => {
          notified.push({ to, payload });
        },
      },
    );

    const v = await svc.updateVideoProgress('u1', 'l1', 'm1', 't1', 85, 120, 80);
    expect(v.video_completed_at).toBeTruthy();

    await svc.markReflectionSubmitted('u1', 'l1', 'm1', 't1');
    await svc.markQuizPassed('u1', 'l1', 'm1', 't1');
    const doneByForum = await svc.markForumPosted('u1', 'l1', 'm1', 't1');
    expect(doneByForum.status).toBe('completed');

    const completed = await svc.markCompleted('u1', 'l1');
    expect(completed.status).toBe('completed');
    await new Promise((r) => setTimeout(r, 0));
    expect(notified).toHaveLength(1);
    expect(notified[0].to).toEqual(['form-1']);
  });

  it('aggregates student activity bands, never-started enrollees, and track stats in FormatorService', async () => {
    const now = new Date();
    const daysAgoIso = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();

    const tracks: FormationTrack[] = [
      {
        id: 't1',
        title: 'Trilha Formador',
        description: '',
        type: 'vocacional',
        required_roles: ['recantiano'],
        order: 1,
        is_published: true,
        module_ids: ['m1'],
        formator_ids: ['form-1'],
        age_rating: 'L',
        created_at: '2026-01-01',
      },
    ];
    const progresses: LessonProgress[] = [
      {
        id: 'p1',
        user_id: 's-active',
        lesson_id: 'l1',
        module_id: 'm1',
        track_id: 't1',
        status: 'completed',
        video_watch_percent: 100,
        video_watch_seconds: 10,
        video_last_position_seconds: 10,
        reflection_submitted: true,
        quiz_passed: true,
        forum_post_made: true,
        created_at: '2026-01-01',
        updated_at: daysAgoIso(1),
      },
      {
        id: 'p2',
        user_id: 's-attention',
        lesson_id: 'l1',
        module_id: 'm1',
        track_id: 't1',
        status: 'in_progress',
        video_watch_percent: 20,
        video_watch_seconds: 2,
        video_last_position_seconds: 2,
        reflection_submitted: false,
        quiz_passed: false,
        forum_post_made: false,
        created_at: '2026-01-01',
        updated_at: daysAgoIso(10),
      },
      {
        id: 'p3',
        user_id: 's-stale',
        lesson_id: 'l1',
        module_id: 'm1',
        track_id: 't1',
        status: 'in_progress',
        video_watch_percent: 20,
        video_watch_seconds: 2,
        video_last_position_seconds: 2,
        reflection_submitted: false,
        quiz_passed: false,
        forum_post_made: false,
        created_at: '2026-01-01',
        updated_at: daysAgoIso(20),
      },
    ];

    const users: Record<string, FirebaseUser> = {
      's-active': {
        id: 's-active',
        name: 'Ativo',
        email: 'a@test',
        role: 'recantiano',
      } as FirebaseUser,
      's-attention': {
        id: 's-attention',
        name: 'Atencao',
        email: 'b@test',
        role: 'recantiano',
      } as FirebaseUser,
      's-stale': {
        id: 's-stale',
        name: 'Parado',
        email: 'c@test',
        role: 'recantiano',
      } as FirebaseUser,
      's-never': {
        id: 's-never',
        name: 'Nunca',
        email: 'd@test',
        role: 'recantiano',
      } as FirebaseUser,
    };

    const emptySvc = new FormatorService({
      tracks: { findAll: async () => [], findByFormator: async () => [] },
      progress: { findByTracks: async () => [], findByUser: async () => [] },
      lessons: { findByIds: async () => [] },
      enrollments: { findApprovedByTracks: async () => [] },
      getUser: async () => null,
      getTrackLessonCounts: async () => new Map(),
    });
    expect((await emptySvc.getMyStudents('form-1', false)).stats.totalStudents).toBe(0);

    const svc = new FormatorService({
      tracks: {
        findAll: async () => tracks,
        findByFormator: async (uid) => tracks.filter((t) => t.formator_ids?.includes(uid)),
      },
      progress: {
        findByTracks: async () => progresses,
        findByUser: async (uid) => progresses.filter((p) => p.user_id === uid),
      },
      lessons: {
        findByIds: async () => [{ id: 'l1', title: 'Aula Inicial' } as FormationLesson],
      },
      enrollments: {
        findApprovedByTracks: async () => [
          {
            id: 'e1',
            user_id: 's-never',
            track_id: 't1',
            status: 'approved',
            requested_at: '2026-01-01',
          },
          {
            id: 'e2',
            user_id: 'deleted-user',
            track_id: 't1',
            status: 'approved',
            requested_at: '2026-01-01',
          },
        ],
      },
      getUser: async (uid) => users[uid] ?? null,
      getTrackLessonCounts: async () => new Map([['t1', 2]]),
    });

    const scope = await svc.getMyStudents('form-1', false);
    expect(scope.stats.totalStudents).toBe(4);
    expect(scope.stats.activeLast7d).toBe(1);
    expect(scope.stats.attention7to14d).toBe(1);
    expect(scope.stats.staleOver14d).toBe(1);
    expect(scope.stats.neverStarted).toBe(1);
    expect(scope.stats.completionRate).toBe(17);

    const detail = await svc.getStudentDetail('form-1', true, 's-active');
    expect(detail.tracks).toHaveLength(1);
    expect(detail.lessonCounts.get('t1')).toBe(2);

    const titleMap = await svc.resolveLessonTitles(progresses);
    expect(titleMap.get('l1')).toBe('Aula Inicial');
  });
});

describe('application/formation/FormationAdminService & lesson/LessonPageService', () => {
  it('performs full track/type/module/lesson CRUD and cascade deletion cleanly', async () => {
    const tracks: FormationTrack[] = [];
    const modules: FormationModule[] = [];
    const lessons: FormationLesson[] = [];
    const types: FormationTrackType[] = [];
    let seq = 1;

    const deps: FormationAdminServiceDeps = {
      tracks: {
        async findAll() {
          return [...tracks];
        },
        async findById(id) {
          return tracks.find((t) => t.id === id) ?? null;
        },
        async create(data) {
          const t: FormationTrack = { id: `tr-${seq++}`, ...data };
          tracks.push(t);
          return t;
        },
        async update(id, data) {
          const idx = tracks.findIndex((t) => t.id === id);
          if (idx < 0) return null;
          tracks[idx] = { ...tracks[idx], ...data };
          return tracks[idx];
        },
        async remove(id) {
          const idx = tracks.findIndex((t) => t.id === id);
          if (idx >= 0) tracks.splice(idx, 1);
        },
        async updateModuleOrder(trackId, moduleIds) {
          const t = tracks.find((x) => x.id === trackId);
          if (t) t.module_ids = moduleIds;
        },
      },
      modules: {
        async findByIds(ids) {
          return modules.filter((m) => ids.includes(m.id));
        },
        async findById(id) {
          return modules.find((m) => m.id === id) ?? null;
        },
        async create(data) {
          const m: FormationModule = { id: `mod-${seq++}`, ...data };
          modules.push(m);
          return m;
        },
        async update(id, data) {
          const idx = modules.findIndex((m) => m.id === id);
          if (idx < 0) return null;
          modules[idx] = { ...modules[idx], ...data };
          return modules[idx];
        },
        async remove(id) {
          const idx = modules.findIndex((m) => m.id === id);
          if (idx >= 0) modules.splice(idx, 1);
        },
        async updateLessonOrder(moduleId, lessonIds) {
          const m = modules.find((x) => x.id === moduleId);
          if (m) m.lesson_ids = lessonIds;
        },
      },
      lessons: {
        async findByIds(ids) {
          return lessons.filter((l) => ids.includes(l.id));
        },
        async findById(id) {
          return lessons.find((l) => l.id === id) ?? null;
        },
        async create(data) {
          const l: FormationLesson = { id: `les-${seq++}`, ...data };
          lessons.push(l);
          return l;
        },
        async update(id, data) {
          const idx = lessons.findIndex((l) => l.id === id);
          if (idx < 0) return null;
          lessons[idx] = { ...lessons[idx], ...data };
          return lessons[idx];
        },
        async remove(id) {
          const idx = lessons.findIndex((l) => l.id === id);
          if (idx >= 0) lessons.splice(idx, 1);
        },
      },
      trackTypes: {
        async findAll() {
          return [...types];
        },
        async create(data) {
          const tt: FormationTrackType = { id: `tt-${seq++}`, ...data };
          types.push(tt);
          return tt;
        },
        async update(id, data) {
          const idx = types.findIndex((t) => t.id === id);
          if (idx < 0) return null;
          types[idx] = { ...types[idx], ...data };
          return types[idx];
        },
        async remove(id) {
          const idx = types.findIndex((t) => t.id === id);
          if (idx >= 0) types.splice(idx, 1);
        },
      },
    };
    const svc = new FormationAdminService(deps);

    await expect(
      svc.saveTrack({
        title: '  ',
        description: '',
        type: 'pre',
        required_roles: [],
        order: 1,
        is_published: true,
      }),
    ).rejects.toThrow('Título da trilha vazio');
    await expect(
      svc.saveTrack({
        id: 'missing',
        title: 'Ok',
        description: '',
        type: 'pre',
        required_roles: [],
        order: 1,
        is_published: true,
      }),
    ).rejects.toThrow('Trilha não encontrada');

    const track = await svc.saveTrack({
      title: 'Trilha 1',
      description: 'Desc',
      type: 'pre',
      required_roles: ['recantiano'],
      order: 1,
      is_published: true,
    });
    await svc.saveTrack({
      id: track.id,
      title: 'Trilha Editada',
      description: 'Desc',
      type: 'pre',
      required_roles: ['recantiano'],
      order: 1,
      is_published: true,
    });
    expect(await svc.listTracks()).toHaveLength(1);
    expect((await svc.getTrack(track.id))?.title).toBe('Trilha Editada');

    // TrackTypes
    await expect(svc.saveTrackType({ slug: 's', label: ' ', order: 1 })).rejects.toThrow();
    await expect(svc.saveTrackType({ slug: ' ', label: 'L', order: 1 })).rejects.toThrow();
    await expect(
      svc.saveTrackType({ id: 'missing', slug: 's', label: 'L', order: 1 }),
    ).rejects.toThrow();
    const tt = await svc.saveTrackType({ slug: 'etapas', label: 'Etapas', order: 1 });
    await svc.saveTrackType({ id: tt.id, slug: 'etapas-2', label: 'Etapas 2', order: 2 });
    expect(await svc.listTrackTypes()).toHaveLength(1);
    await svc.deleteTrackType(tt.id);
    expect(await svc.listTrackTypes()).toHaveLength(0);

    // Modules & Lessons
    await expect(
      svc.saveModule({ track_id: track.id, title: '  ', description: '', order: 1 }),
    ).rejects.toThrow();
    await expect(
      svc.saveModule({ id: 'missing', track_id: track.id, title: 'M', description: '', order: 1 }),
    ).rejects.toThrow();

    const mod = await svc.saveModule({
      track_id: track.id,
      title: 'Mod 1',
      description: '',
      order: 1,
    });
    await svc.saveModule({
      id: mod.id,
      track_id: track.id,
      title: 'Mod 1B',
      description: '',
      order: 1,
    });
    expect(tracks[0].module_ids).toEqual([mod.id]);
    expect(await svc.listModulesByTrack(track.id)).toHaveLength(1);
    expect(await svc.listModulesByTrack('missing')).toEqual([]);

    await expect(
      svc.saveLesson({ module_id: mod.id, title: '  ', description: '', order: 1 }),
    ).rejects.toThrow();
    await expect(
      svc.saveLesson({ id: 'missing', module_id: mod.id, title: 'A', description: '', order: 1 }),
    ).rejects.toThrow();

    const l1 = await svc.saveLesson({
      module_id: mod.id,
      title: 'Aula 1',
      description: '',
      order: 1,
    });
    const l2 = await svc.saveLesson({
      module_id: mod.id,
      title: 'Aula 2',
      description: '',
      order: 2,
    });
    await svc.saveLesson({
      id: l1.id,
      module_id: mod.id,
      title: 'Aula 1B',
      description: '',
      order: 1,
    });
    expect(await svc.listLessonsByModule(mod.id)).toHaveLength(2);
    expect(await svc.listLessonsByModule('missing')).toEqual([]);

    await svc.deleteLesson(l2.id);
    expect(modules[0].lesson_ids).toEqual([l1.id]);
    await svc.deleteLesson('missing');

    await svc.deleteTrack(track.id);
    expect(tracks).toHaveLength(0);
    expect(modules).toHaveLength(0);
    expect(lessons).toHaveLength(0);

    // No-op deletes
    await svc.deleteTrack('missing');
    await svc.deleteModule('missing');
  });

  it('resolves siblings, prev, and next in LessonPageService and throws on missing lesson', async () => {
    const track = { id: 't1', title: 'T1' } as FormationTrack;
    const mod = { id: 'm1', title: 'M1' } as FormationModule;
    const l1 = { id: 'l1', title: 'L1' } as FormationLesson;
    const l2 = { id: 'l2', title: 'L2' } as FormationLesson;

    const svc = new LessonPageService({
      async getTrackWithProgress() {
        return {
          track,
          completedLessons: 1,
          totalLessons: 2,
          modules: [
            {
              module: mod,
              completedCount: 1,
              lessons: [
                { lesson: l1, progress: null, unlockResult: { isUnlocked: true, blockedBy: [] } },
                { lesson: l2, progress: null, unlockResult: { isUnlocked: true, blockedBy: [] } },
              ],
            },
          ],
        };
      },
    });

    const p1 = await svc.getLessonPage('t1', 'l1', 'u1', false);
    expect(p1.prev).toBeUndefined();
    expect(p1.next?.lesson.id).toBe('l2');

    const p2 = await svc.getLessonPage('t1', 'l2', 'u1', false);
    expect(p2.prev?.lesson.id).toBe('l1');
    expect(p2.next).toBeUndefined();

    await expect(svc.getLessonPage('t1', 'missing', 'u1', false)).rejects.toThrow('não encontrada');
  });
});
