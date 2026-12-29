import {
  clearLessonComponents,
  registerLessonComponent,
} from '@/application/lesson/LessonComponentRegistry';
import { ACTIVITY_KIND_LABELS } from '@/domain/formation/activity';
import {
  resolveLessonImage,
  resolveModuleImage,
  resolveTrackImage,
} from '@/domain/formation/entities/ImageFallback';
import { Lesson } from '@/domain/formation/entities/Lesson';
import { Progress } from '@/domain/formation/entities/Progress';
import {
  TRACK_TYPE_DESCRIPTIONS,
  TRACK_TYPE_LABELS,
  Track,
} from '@/domain/formation/entities/Track';
import { UnlockRuleEngine } from '@/domain/formation/entities/UnlockRuleEngine';
import { WRITING_KIND_LABELS } from '@/domain/formation/writings';
import { effectiveComponents, flagsToComponents } from '@/domain/lesson-components/migrationShim';
import type {
  FormationLesson,
  FormationModule,
  FormationTrack,
  LessonProgress,
  ModuleWithProgress,
} from '@/domain/formation/types';
import type { LessonComponent } from '@/domain/lesson-components/types';

function makeTrack(overrides: Partial<FormationTrack> = {}): FormationTrack {
  return {
    id: 't1',
    title: 'Trilha Inicial',
    description: 'Desc',
    type: 'pre-vocacional',
    order: 1,
    required_roles: ['recantiano'],
    module_ids: ['m1'],
    is_published: true,
    age_rating: 'L',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeLesson(overrides: Partial<FormationLesson> = {}): FormationLesson {
  return {
    id: 'l1',
    module_id: 'm1',
    title: 'Aula 1',
    description: '',
    order: 1,
    video_url: 'https://youtu.be/abc',
    video_duration_seconds: 600,
    min_watch_percent: 80,
    unlock_after_hours: 0,
    requires_reflection: false,
    requires_quiz: false,
    requires_forum_post: false,
    apostila_content: '',
    material_ids: [],
    highlight_quotes: [],
    practical_activity: '',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeProgress(overrides: Partial<LessonProgress> = {}): LessonProgress {
  return {
    id: 'u1_l1',
    user_id: 'u1',
    lesson_id: 'l1',
    module_id: 'm1',
    track_id: 't1',
    status: 'in_progress',
    video_watch_percent: 0,
    video_watch_seconds: 0,
    video_last_position_seconds: 0,
    reflection_submitted: false,
    quiz_passed: false,
    forum_post_made: false,
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('domain/formation/ImageFallback', () => {
  it('cascades track -> module -> lesson thumbnails cleanly', () => {
    const modWithImg: FormationModule = {
      id: 'm1',
      track_id: 't1',
      title: 'M1',
      description: '',
      order: 1,
      lesson_ids: ['l1'],
      thumbnail_url: 'https://img/mod.jpg',
      created_at: '',
    };
    const modNoImg: FormationModule = { ...modWithImg, id: 'm2', thumbnail_url: undefined };
    const lessonImg = makeLesson({ module_id: 'm2', thumbnail_url: 'https://img/lesson.jpg' });

    expect(
      resolveTrackImage(makeTrack({ thumbnail_url: 'https://img/track.jpg' }), [modWithImg]),
    ).toBe('https://img/track.jpg');
    expect(resolveTrackImage(makeTrack(), [modNoImg, modWithImg], [lessonImg])).toBe(
      'https://img/mod.jpg',
    );
    expect(resolveTrackImage(makeTrack(), [modNoImg], [lessonImg])).toBe('https://img/lesson.jpg');
    expect(resolveTrackImage(makeTrack())).toBeUndefined();

    expect(resolveModuleImage(modWithImg, [lessonImg])).toBe('https://img/mod.jpg');
    expect(resolveModuleImage(modNoImg, [lessonImg])).toBe('https://img/lesson.jpg');
    expect(resolveLessonImage(lessonImg)).toBe('https://img/lesson.jpg');
  });
});

describe('domain/formation/Lesson & Progress & Track', () => {
  it('validates lessons, formats durations, and provides defaults', () => {
    expect(Lesson.validate(makeLesson())).toEqual([]);
    expect(
      Lesson.validate({ title: '', video_url: '', min_watch_percent: 150, unlock_after_hours: -1 }),
    ).toHaveLength(4);
    expect(Lesson.durationLabel(125)).toBe('2:05');
    expect(Lesson.durationLabel(3725)).toBe('1h 02m');
    expect(Lesson.defaults().min_watch_percent).toBe(100);
  });

  it('tracks Progress lifecycle states and video updates without mutating', () => {
    const initial = Progress.initial('u1', 'l1', 'm1', 't1');
    expect(initial.status).toBe('locked');
    expect(Progress.isCompleted({ ...initial, id: '1', status: 'completed' })).toBe(true);
    expect(Progress.canMarkCompleted({ ...initial, id: '1', status: 'unlocked' })).toBe(true);
    expect(Progress.canMarkCompleted({ ...initial, id: '1', status: 'completed' })).toBe(false);

    const videoPatch = Progress.withVideoUpdate({ ...initial, id: '1' }, 90, 540, 80);
    expect(videoPatch.status).toBe('in_progress');
    expect(videoPatch.video_watch_percent).toBe(90);
    expect(typeof videoPatch.video_completed_at).toBe('string');

    expect(Progress.nextStatus('completed', false)).toBe('completed');
    expect(Progress.nextStatus('in_progress', true)).toBe('completed');
    expect(Progress.nextStatus('locked', false)).toBe('locked');
    expect(Progress.nextStatus('unlocked', false)).toBe('in_progress');
  });

  it('checks Track role access, metadata labels, validation, and visibility filtering', () => {
    expect(Track.isAccessibleByRole(makeTrack(), 'admin')).toBe(true);
    expect(Track.isAccessibleByRole(makeTrack(), null)).toBe(false);
    expect(Track.isAccessibleByRole(makeTrack(), 'recantiano')).toBe(true);
    expect(Track.isAccessibleByRole(makeTrack(), 'benfeitor')).toBe(false);
    expect(Track.isAccessibleByRole(makeTrack({ required_roles: [] }), 'benfeitor')).toBe(true);

    expect(Track.typeLabel('vocacional')).toBe(TRACK_TYPE_LABELS.vocacional);
    expect(Track.typeDescription('etapas')).toBe(TRACK_TYPE_DESCRIPTIONS.etapas);
    expect(Track.validate(makeTrack())).toEqual([]);
    expect(Track.validate({ title: '' })).toHaveLength(2);

    const l1 = {
      lesson: makeLesson({ id: 'l1' }),
      progress: makeProgress({ status: 'completed' }),
      unlockResult: { isUnlocked: true, blockedBy: [] },
    };
    const l2 = {
      lesson: makeLesson({ id: 'l2' }),
      progress: makeProgress({ status: 'in_progress' }),
      unlockResult: { isUnlocked: true, blockedBy: [] },
    };
    const l3 = {
      lesson: makeLesson({ id: 'l3' }),
      progress: null,
      unlockResult: { isUnlocked: false, blockedBy: ['previous_lesson' as const] },
    };
    const mods: ModuleWithProgress[] = [
      {
        module: {
          id: 'm1',
          track_id: 't1',
          title: 'M1',
          description: '',
          order: 1,
          lesson_ids: ['l1', 'l2'],
          created_at: '',
        },
        lessons: [l1, l2],
        completedCount: 1,
      },
      {
        module: {
          id: 'm2',
          track_id: 't1',
          title: 'M2',
          description: '',
          order: 2,
          lesson_ids: ['l3'],
          created_at: '',
        },
        lessons: [l3],
        completedCount: 0,
      },
    ];

    expect(Track.filterLessonsForVisibility(mods, 'all')).toBe(mods);
    expect(
      Track.filterLessonsForVisibility(mods, 'current_only').flatMap((m) =>
        m.lessons.map((l) => l.lesson.id),
      ),
    ).toEqual(['l2']);
    expect(
      Track.filterLessonsForVisibility(mods, 'current_and_next').flatMap((m) =>
        m.lessons.map((l) => l.lesson.id),
      ),
    ).toEqual(['l2', 'l3']);
  });
});

describe('domain/formation/UnlockRuleEngine & migrationShim & labels', () => {
  afterEach(() => {
    clearLessonComponents();
  });

  it('evaluates unlock blockers including previous lesson, habits, and time lock', () => {
    expect(
      UnlockRuleEngine.evaluate({
        lesson: makeLesson(),
        progress: null,
        userHabitsBlocked: false,
        previousLessonCompleted: false,
      }),
    ).toEqual({ isUnlocked: false, blockedBy: ['previous_lesson'] });

    expect(
      UnlockRuleEngine.evaluate({
        lesson: makeLesson(),
        progress: null,
        userHabitsBlocked: true,
        previousLessonCompleted: true,
      }),
    ).toEqual({ isUnlocked: false, blockedBy: ['habits'] });

    expect(
      UnlockRuleEngine.evaluate({
        lesson: makeLesson(),
        progress: null,
        userHabitsBlocked: false,
        previousLessonCompleted: true,
        previousLessonHabitGateMet: false,
      }),
    ).toEqual({ isUnlocked: false, blockedBy: ['habits'] });

    const twoHoursAgo = new Date(Date.now() - 2 * 3_600_000).toISOString();
    const lockedByTime = UnlockRuleEngine.evaluate({
      lesson: makeLesson({ unlock_after_hours: 10 }),
      progress: makeProgress({ video_completed_at: twoHoursAgo }),
      userHabitsBlocked: false,
      previousLessonCompleted: true,
    });
    expect(lockedByTime.isUnlocked).toBe(false);
    expect(lockedByTime.blockedBy).toEqual(['time_lock']);
    expect(lockedByTime.timeRemainingSeconds).toBeGreaterThan(0);

    expect(
      UnlockRuleEngine.calcTimeLockRemaining(makeLesson({ unlock_after_hours: 0 }), null),
    ).toBeUndefined();
    expect(UnlockRuleEngine.blockerLabel('time_lock')).toBe('Aguarde o tempo de reflexão');
  });

  it('evaluates lesson plugin components using registered plugins', async () => {
    const EmptyStub = () => null;
    const passPlugin: LessonComponent<{ ok: boolean }> = {
      kind: 'reflection',
      label: 'Reflection',
      icon: EmptyStub,
      defaultConfig: { ok: false },
      defaultRequired: true,
      EditorComponent: EmptyStub,
      PlayerComponent: EmptyStub,
      ChecklistRowComponent: EmptyStub,
      async isCompleted(cfg) {
        return cfg.ok;
      },
      summary: () => ({ label: 'Reflection' }),
    };
    registerLessonComponent(passPlugin);

    const lesson = makeLesson({
      components: [
        { id: 'c1', kind: 'reflection', required: true, order: 0, config: { ok: true } },
        { id: 'c2', kind: 'reflection', required: true, order: 1, config: { ok: false } },
        { id: 'c3', kind: 'quiz', required: true, order: 2, config: {} }, // unregistered -> does not block
        { id: 'c4', kind: 'reflection', required: false, order: 3, config: { ok: false } }, // optional
      ],
    });

    const missing = await UnlockRuleEngine.evaluateComponents(lesson, {
      userId: 'u1',
      trackId: 't1',
      moduleId: 'm1',
      lessonId: 'l1',
    });
    expect(missing).toEqual(['c2']);
  });

  it('migrates legacy flags to LessonComponentInstance[] and exposes activity/writing labels', () => {
    const legacy = makeLesson({
      unlock_after_hours: 48,
      requires_reflection: true,
      requires_quiz: true,
      quiz_id: 'q1',
      requires_forum_post: true,
      requires_flashcards: true,
      requires_case_study: true,
      requires_word_search: true,
      requires_crossword: true,
      requires_mind_map: true,
      habit_ids: ['h1'],
    });

    const migrated = flagsToComponents(legacy);
    expect(migrated.map((c) => c.kind)).toEqual([
      'video',
      'time_wait_days',
      'reflection',
      'quiz',
      'forum_ask',
      'flashcards',
      'case_study',
      'word_search',
      'crossword',
      'mind_map',
      'habit_days',
    ]);
    expect(migrated.find((c) => c.kind === 'mind_map')?.required).toBe(false);
    expect(effectiveComponents(legacy)).toHaveLength(11);

    const explicit = makeLesson({
      components: [{ id: 'only', kind: 'video', required: true, order: 0, config: {} }],
    });
    expect(effectiveComponents(explicit).map((c) => c.id)).toEqual(['only']);

    expect(ACTIVITY_KIND_LABELS.quiz).toBe('Quiz');
    expect(WRITING_KIND_LABELS.reflection).toBe('Reflexão');
  });
});
