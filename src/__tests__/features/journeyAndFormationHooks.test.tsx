import React from 'react';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useJourneyData } from '@/features/journey/hooks/useJourneyData';
import { JourneyHero } from '@/features/journey/components/JourneyHero/JourneyHero';
import { ContinueCard } from '@/features/journey/components/ContinueCard/ContinueCard';
import { TracksInProgress } from '@/features/journey/components/TracksInProgress/TracksInProgress';
import { BookShelf } from '@/features/journey/components/BookShelf/BookShelf';
import { QuickAccess } from '@/features/journey/components/QuickAccess/QuickAccess';
import { useLessonChecklist } from '@/features/progress-checklist/hooks/useLessonChecklist';
import { useTrackChecklist } from '@/features/progress-checklist/hooks/useTrackChecklist';
import { useHabits } from '@/features/habits/hooks/useHabits';
import { useFormationTracks } from '@/features/formation/hooks/useFormationTracks';
import { useFormationTrack } from '@/features/formation/hooks/useFormationTrack';
import { useReflection } from '@/features/spiritual-notebook/hooks/useReflection';
import { useNotebookHistory } from '@/features/spiritual-notebook/hooks/useNotebookHistory';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type {
  FormationLesson,
  FormationTrack,
  LessonProgress,
  TrackWithProgress,
} from '@/domain/formation/types';
import type { BookReadingProgress } from '@/domain/library/types';
import type { Habit } from '@/domain/habits/types';
import type { Reflection } from '@/domain/spiritual-notebook/types';

const mockAuth: AuthContextProps = {
  user: {
    uid: 'u1',
    id: 'u1',
    email: 'u1@test.com',
    name: 'Maria',
    role: 'missionario',
  } as unknown as AuthContextProps['user'],
  authProviders: [],
  login: async () => {},
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: () => true,
  loading: false,
  dynamicPermissions: {},
  permissionsLoaded: true,
};

function AuthWrapper({ children }: { children: React.ReactNode }) {
  return <AuthContext.Provider value={mockAuth}>{children}</AuthContext.Provider>;
}

describe('Journey, Habits, Checklist, Formation & Spiritual Notebook', () => {
  it('useJourneyData agrega trilhas, livros, streak e renderiza componentes da jornada', async () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Introdução ao Carisma',
      description: '',
      type: 'Formação Inicial',
      required_roles: [],
      module_ids: ['m1'],
      age_rating: 'L',
      is_published: true,
      order: 0,
      created_at: '',
    };
    const lesson: FormationLesson = {
      id: 'l1',
      module_id: 'm1',
      title: 'O Amor Misericordioso',
      description: '',
      order: 0,
      video_url: '',
      video_duration_seconds: 100,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: false,
      requires_quiz: false,
      requires_forum_post: false,
      material_ids: [],
      highlight_quotes: [],
      components: [],
      created_at: '',
    };
    const lp: LessonProgress = {
      id: 'lp1',
      user_id: 'u1',
      track_id: 't1',
      module_id: 'm1',
      lesson_id: 'l1',
      status: 'completed',
      video_watch_percent: 100,
      video_watch_seconds: 100,
      video_last_position_seconds: 100,
      reflection_submitted: false,
      quiz_passed: false,
      forum_post_made: false,
      created_at: '',
      updated_at: new Date().toISOString(),
    };
    const bp: BookReadingProgress = {
      id: 'bp1',
      user_id: 'u1',
      book_id: 'b1',
      book_title: 'Diário Espiritual',
      last_chapter_order: 2,
      percent: 100,
      updated_at: '2025-01-01T10:00:00Z',
    };

    const journeyDeps = {
      progressRepo: { findByUser: async () => [lp] },
      bookProgressRepo: { findByUser: async () => [bp] },
      lessonRepo: { findById: async () => lesson },
      trackRepo: { findById: async () => track },
      formation: { getTrackLessonCounts: async () => new Map([['t1', 2]]) },
    };

    const { result } = renderHook(() => useJourneyData('u1', journeyDeps));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.totalLessonsCompleted).toBe(1);
    expect(result.current.totalBooksRead).toBe(1);
    expect(result.current.lastActivity?.kind).toBe('lesson');

    render(
      <div>
        <JourneyHero
          userName="Maria Silva"
          streakDays={result.current.streakDays}
          lessonsCompleted={result.current.totalLessonsCompleted}
          booksRead={result.current.totalBooksRead}
        />
        {result.current.lastActivity && <ContinueCard lastActivity={result.current.lastActivity} />}
        <TracksInProgress tracks={result.current.tracksInProgress} />
        <BookShelf books={result.current.books} />
        <QuickAccess canHabits canNotebook canChallenges />
      </div>,
    );

    expect(screen.getByText(/Maria/i)).toBeInTheDocument();
    expect(screen.getAllByText('Introdução ao Carisma').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Estante')).toBeInTheDocument();
    expect(screen.getByText('Atalhos')).toBeInTheDocument();
  });

  it('useLessonChecklist, useTrackChecklist e useHabits operam via DI', async () => {
    const lesson: FormationLesson = {
      id: 'l1',
      module_id: 'm1',
      title: 'Aula 1',
      description: '',
      order: 0,
      video_url: '',
      video_duration_seconds: 100,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: true,
      requires_quiz: true,
      requires_forum_post: false,
      material_ids: [],
      highlight_quotes: [],
      components: [],
      created_at: '',
    };
    const progress: LessonProgress = {
      id: 'p1',
      user_id: 'u1',
      track_id: 't1',
      module_id: 'm1',
      lesson_id: 'l1',
      status: 'in_progress',
      video_watch_percent: 90,
      video_watch_seconds: 90,
      video_last_position_seconds: 90,
      reflection_submitted: true,
      quiz_passed: false,
      forum_post_made: false,
      created_at: '',
      updated_at: '',
    };

    const lcService = {
      getLessonWithProgress: async () => ({
        lesson,
        progress,
        unlockResult: { isUnlocked: true, blockedBy: [] },
      }),
    };
    const lcRepo = {
      subscribe: (_u: string, _l: string, cb: (p: LessonProgress | null) => void) => {
        cb(progress);
        return () => {};
      },
    };
    const lc = renderHook(() =>
      useLessonChecklist({
        userId: 'u1',
        lessonId: 'l1',
        moduleId: 'm1',
        trackId: 't1',
        service: lcService,
        repo: lcRepo,
      }),
    );
    await waitFor(() => expect(lc.result.current.loading).toBe(false));
    expect(lc.result.current.completed).toBe(2);
    expect(lc.result.current.total).toBe(3);

    const tcData: TrackWithProgress = {
      track: {
        id: 't1',
        title: 'T1',
        description: '',
        type: 'formation',
        required_roles: [],
        module_ids: [],
        age_rating: 'L',
        is_published: true,
        order: 0,
        created_at: '',
      },
      modules: [],
      totalLessons: 4,
      completedLessons: 3,
    };
    const tcService = { getTrackWithProgress: async () => tcData };
    const tc = renderHook(() =>
      useTrackChecklist({ userId: 'u1', trackId: 't1', service: tcService }),
    );
    await waitFor(() => expect(tc.result.current.loading).toBe(false));
    expect(tc.result.current.percent).toBe(75);

    const habit: Habit = {
      id: 'h1',
      title: 'Terço diário',
      category: 'oracao',
      required_for_roles: ['missionario'],
      order: 0,
      source: 'community',
      created_by: 'u1',
      created_at: '',
    };
    let logged = false;
    const habitLogSample = {
      id: 'log1',
      habit_id: 'h1',
      user_id: 'u1',
      log_date: '2025-01-01',
      logged_at: '2025-01-01T10:00:00Z',
    };
    const habitServiceDi = {
      listForUserScoped: async () => [habit],
      logDate: async () => {
        logged = true;
        return habitLogSample;
      },
      unlogDate: async () => {
        logged = false;
      },
    };
    const habitLogRepoDi = {
      findByUserAndHabit: async () => (logged ? [habitLogSample] : []),
    };
    const hh = renderHook(() =>
      useHabits({
        userId: 'u1',
        role: 'missionario',
        service: habitServiceDi,
        logRepo: habitLogRepoDi,
      }),
    );
    await waitFor(() => expect(hh.result.current.loading).toBe(false));
    expect(hh.result.current.totalHabits).toBe(1);
    await act(async () => {
      await hh.result.current.toggleDate('h1', '2025-01-01');
    });
    expect(logged).toBe(true);
  });

  it('useFormationTracks, useFormationTrack, useReflection e useNotebookHistory funcionam via DI', async () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Trilha 1',
      description: '',
      type: 'formation',
      required_roles: [],
      module_ids: [],
      age_rating: 'L',
      is_published: true,
      order: 0,
      created_at: '',
    };
    const ftService = { getTracksForUser: async () => [track] };
    const grantedSet = new Set<string>();
    const ft = renderHook(() => useFormationTracks(ftService, grantedSet), {
      wrapper: AuthWrapper,
    });
    await waitFor(() => expect(ft.result.current.loading).toBe(false));
    expect(ft.result.current.tracks).toHaveLength(1);

    const trDetail: TrackWithProgress = {
      track,
      modules: [],
      totalLessons: 2,
      completedLessons: 1,
    };
    const ftrService = { getTrackWithProgress: async () => trDetail };
    const ftr = renderHook(() => useFormationTrack('t1', false, ftrService), {
      wrapper: AuthWrapper,
    });
    await waitFor(() => expect(ftr.result.current.loading).toBe(false));
    expect(ftr.result.current.data?.completedLessons).toBe(1);

    const sampleRefl: Reflection = {
      id: 'r1',
      user_id: 'u1',
      lesson_id: 'l1',
      lesson_title: 'Aula 1',
      module_title: 'M1',
      track_id: 't1',
      track_title: 'T1',
      content: 'Minha reflexão',
      status: 'draft',
      created_at: '',
      updated_at: '',
    };
    const reflService = {
      findByLesson: async () => sampleRefl,
      saveDraft: async () => ({ ...sampleRefl, content: 'Rascunho salvo' }),
      submit: async () => ({ ...sampleRefl, status: 'submitted' as const }),
      addPostReviewNote: async () => ({ ...sampleRefl, status: 'submitted' as const }),
      listByUser: async () => [sampleRefl],
    };
    const lessonCtx = {
      lessonId: 'l1',
      lessonTitle: 'Aula 1',
      moduleTitle: 'M1',
      trackId: 't1',
      trackTitle: 'T1',
    };
    const rf = renderHook(() => useReflection(lessonCtx, reflService), {
      wrapper: AuthWrapper,
    });
    await waitFor(() => expect(rf.result.current.loading).toBe(false));
    await act(async () => {
      await rf.result.current.saveDraft('Rascunho salvo');
      await rf.result.current.submit();
      await rf.result.current.addNote('Nota pós revisão');
    });
    expect(rf.result.current.reflection?.status).toBe('submitted');

    const nh = renderHook(() => useNotebookHistory(reflService), { wrapper: AuthWrapper });
    await waitFor(() => expect(nh.result.current.loading).toBe(false));
    expect(nh.result.current.reflections).toHaveLength(1);
  });
});
