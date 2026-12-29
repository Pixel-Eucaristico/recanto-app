import { FormationService } from '@/application/formation/FormationService.core';
import { LessonProgressReconciler } from '@/application/formation/LessonProgressReconciler.core';
import {
  clearLessonComponents,
  registerLessonComponent,
} from '@/application/lesson/LessonComponentRegistry';
import type {
  FormationLesson,
  FormationModule,
  FormationTrack,
  LessonProgress,
} from '@/domain/formation/types';
import type { LessonComponent } from '@/domain/lesson-components/types';

describe('application/formation/FormationService full branches', () => {
  afterEach(() => {
    clearLessonComponents();
  });

  it('evaluates tracks, full curriculum progress, habit gates, and component completion', async () => {
    const EmptyStub = () => null;
    const compPlugin: LessonComponent<{ done: boolean }> = {
      kind: 'reflection',
      label: 'Reflexão',
      icon: EmptyStub,
      defaultConfig: { done: false },
      defaultRequired: true,
      EditorComponent: EmptyStub,
      PlayerComponent: EmptyStub,
      ChecklistRowComponent: EmptyStub,
      isCompleted: async (cfg) => cfg.done,
      summary: () => ({ label: 'Reflexão' }),
    };
    registerLessonComponent(compPlugin);

    const track: FormationTrack = {
      id: 't1',
      title: 'Trilha Completa',
      description: 'Desc',
      type: 'vocacional',
      required_roles: ['recantiano'],
      order: 1,
      is_published: true,
      module_ids: ['m1'],
      age_rating: 'L',
      created_at: '2026-01-01',
    };
    const mod: FormationModule = {
      id: 'm1',
      title: 'Módulo 1',
      description: '',
      track_id: 't1',
      order: 1,
      lesson_ids: ['l1', 'l2'],
      created_at: '2026-01-01',
    };
    const lessons: FormationLesson[] = [
      {
        id: 'l1',
        module_id: 'm1',
        title: 'Aula 1',
        description: '',
        order: 1,
        video_url: '',
        video_duration_seconds: 60,
        min_watch_percent: 80,
        unlock_after_hours: 0,
        requires_reflection: false,
        requires_quiz: false,
        requires_forum_post: false,
        highlight_quotes: [],
        material_ids: [],
        habit_ids: ['h1'],
        components: [
          { id: 'c1', kind: 'reflection', required: true, order: 0, config: { done: true } },
        ],
        created_at: '2026-01-01',
      },
      {
        id: 'l2',
        module_id: 'm1',
        title: 'Aula 2',
        description: '',
        order: 2,
        video_url: '',
        video_duration_seconds: 60,
        min_watch_percent: 80,
        unlock_after_hours: 0,
        requires_reflection: false,
        requires_quiz: false,
        requires_forum_post: false,
        highlight_quotes: [],
        material_ids: [],
        created_at: '2026-01-01',
      },
    ];
    const progressStore: LessonProgress[] = [
      {
        id: 'u1_l1',
        user_id: 'u1',
        lesson_id: 'l1',
        module_id: 'm1',
        track_id: 't1',
        status: 'completed',
        video_watch_percent: 100,
        video_watch_seconds: 60,
        video_last_position_seconds: 60,
        reflection_submitted: true,
        quiz_passed: true,
        forum_post_made: true,
        created_at: '2026-01-01',
        updated_at: '2026-01-01',
      },
    ];

    let habitGatePasses = false;
    const svc = new FormationService(
      {
        async findAll() {
          return [track];
        },
        async findByRole() {
          return [track];
        },
        async findPublished() {
          return [track];
        },
        async findById(id) {
          return id === 't1' ? track : null;
        },
        async findByFormator() {
          return [];
        },
        async create() {
          return track;
        },
        async update() {
          return null;
        },
        async remove() {},
        async updateModuleOrder() {},
      },
      {
        async findByTrack() {
          return [mod];
        },
        async findByIds(ids) {
          return ids.includes('m1') ? [mod] : [];
        },
        async findById(id) {
          return id === 'm1' ? mod : null;
        },
        async create() {
          return mod;
        },
        async update() {
          return null;
        },
        async remove() {},
        async updateLessonOrder() {},
      },
      {
        async findByModule() {
          return lessons;
        },
        async findByIds(ids) {
          return lessons.filter((l) => ids.includes(l.id));
        },
        async findById(id) {
          return lessons.find((l) => l.id === id) ?? null;
        },
        async create() {
          return lessons[0];
        },
        async update() {
          return null;
        },
        async remove() {},
      },
      {
        async findByUser() {
          return progressStore;
        },
        async findByUserAndTrack() {
          return progressStore;
        },
        async findByUserAndLesson(_u, lessonId) {
          return progressStore.find((p) => p.lesson_id === lessonId) ?? null;
        },
        subscribe() {
          return () => {};
        },
        async getOrCreate(userId, lessonId, moduleId, trackId) {
          return (
            progressStore.find((p) => p.lesson_id === lessonId) ?? {
              id: `${userId}_${lessonId}`,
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
            }
          );
        },
        async upsert() {
          return progressStore[0];
        },
      },
      {
        async meetsCompletionGate() {
          return habitGatePasses;
        },
      },
    );

    expect(await svc.getTracksForUser('recantiano')).toHaveLength(1);
    expect(await svc.getAllTracks()).toHaveLength(1);
    expect((await svc.getLesson('l1'))?.title).toBe('Aula 1');

    await expect(svc.getTrackWithProgress('missing', 'u1', false)).rejects.toThrow(
      'não encontrada',
    );
    await expect(svc.getLessonWithProgress('u1', 'missing', 'm1', 't1', false)).rejects.toThrow(
      'não encontrada',
    );

    const blockedByHabit = await svc.getTrackWithProgress('t1', 'u1', false);
    expect(blockedByHabit.completedLessons).toBe(1);
    expect(blockedByHabit.modules[0].lessons[1].unlockResult.blockedBy).toContain('habits');

    habitGatePasses = true;
    const unblocked = await svc.getLessonWithProgress('u1', 'l2', 'm1', 't1', false, 'l1');
    expect(unblocked.unlockResult.isUnlocked).toBe(true);
  });
});

describe('application/formation/LessonProgressReconciler full activities', () => {
  it('reconciles video, reflection, quiz, forum, crossword, word search, flashcards, and case study flags', async () => {
    const baseProgress: LessonProgress = {
      id: 'u1_l1',
      user_id: 'u1',
      lesson_id: 'l1',
      module_id: 'm1',
      track_id: 't1',
      status: 'in_progress',
      video_watch_percent: 90,
      video_watch_seconds: 90,
      video_last_position_seconds: 90,
      reflection_submitted: false,
      quiz_passed: false,
      forum_post_made: false,
      created_at: '2026-01-01',
      updated_at: '2026-01-01',
    };

    const reconciler = new LessonProgressReconciler({
      progress: {
        getOrCreate: async () => ({ ...baseProgress }),
        upsert: async (_u, _l, patch) => ({ ...baseProgress, ...patch }),
      },
      reflection: { findByLesson: async () => ({ status: 'submitted' }) },
      quiz: { hasPassed: async () => true },
      communityPost: {
        findByLesson: async () => [{ created_by: 'u1', kind: 'forum' }],
      },
      crossword: {
        getByLesson: async () => ({ id: 'cw1' }),
        getLatestResult: async () => ({ correct: 3, total: 3 }),
      },
      wordSearch: {
        getByLesson: async () => ({ id: 'ws1' }),
        hasCompleted: async () => true,
      },
      flashcard: {
        getDeckByLesson: async () => ({ id: 'fc1' }),
        hasReviewed: async () => true,
      },
      caseStudy: {
        getByLesson: async () => ({ id: 'cs1' }),
        hasRun: async () => true,
      },
    });

    const lesson: FormationLesson = {
      id: 'l1',
      module_id: 'm1',
      title: 'Aula Completa',
      description: '',
      order: 1,
      video_url: '',
      video_duration_seconds: 100,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: true,
      requires_quiz: true,
      quiz_id: 'qz1',
      requires_forum_post: true,
      requires_crossword: true,
      requires_word_search: true,
      requires_flashcards: true,
      requires_case_study: true,
      highlight_quotes: [],
      material_ids: [],
      created_at: '2026-01-01',
    };

    const res = await reconciler.reconcile('u1', lesson, 'm1', 't1');
    expect(res.updated).toBe(true);
    expect(res.changed).toEqual([
      'video_completed_at',
      'reflection_submitted',
      'quiz_passed',
      'forum_post_made',
      'crossword_passed',
      'word_search_passed',
      'flashcards_passed',
      'case_study_passed',
      'status=completed',
    ]);
    expect(res.progress.status).toBe('completed');

    // No changes returns updated: false
    const alreadyDoneReconciler = new LessonProgressReconciler({
      progress: {
        getOrCreate: async () => ({
          ...baseProgress,
          status: 'completed',
          video_completed_at: '2026-01-01',
          reflection_submitted: true,
          quiz_passed: true,
          forum_post_made: true,
          crossword_passed: true,
          word_search_passed: true,
          flashcards_passed: true,
          case_study_passed: true,
        }),
        upsert: async (_u, _l, patch) => ({ ...baseProgress, ...patch }),
      },
    });
    const noop = await alreadyDoneReconciler.reconcile('u1', lesson, 'm1', 't1');
    expect(noop).toMatchObject({ updated: false, changed: [] });

    // Optional errors are swallowed gracefully without breaking reconcile
    const failingOptional = new LessonProgressReconciler({
      progress: {
        getOrCreate: async () => ({ ...baseProgress, video_completed_at: '2026-01-01' }),
        upsert: async (_u, _l, patch) => ({ ...baseProgress, ...patch }),
      },
      crossword: {
        getByLesson: async () => {
          throw new Error('offline');
        },
        getLatestResult: async () => null,
      },
      wordSearch: {
        getByLesson: async () => {
          throw new Error('offline');
        },
        hasCompleted: async () => false,
      },
      flashcard: {
        getDeckByLesson: async () => {
          throw new Error('offline');
        },
        hasReviewed: async () => false,
      },
      caseStudy: {
        getByLesson: async () => {
          throw new Error('offline');
        },
        hasRun: async () => false,
      },
      mindMap: {
        getTemplateByLesson: async () => {
          throw new Error('offline');
        },
      },
      studentMindMap: {
        findByUserAndTemplate: async () => null,
      },
    });
    const failedOptRes = await failingOptional.reconcile(
      'u1',
      {
        ...lesson,
        requires_reflection: false,
        requires_quiz: false,
        requires_forum_post: false,
        requires_mind_map: true,
      },
      'm1',
      't1',
    );
    expect(failedOptRes.updated).toBe(false);
  });
});
