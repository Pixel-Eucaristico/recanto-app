import React from 'react';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { useQuiz } from '@/features/lesson/activities/quiz/hooks/useQuiz';
import { useFlashcardDeck } from '@/features/lesson/activities/flashcards/hooks/useFlashcardDeck';
import { useCrossword } from '@/features/lesson/activities/crossword/hooks/useCrossword';
import { useWordSearch } from '@/features/lesson/activities/word-search/hooks/useWordSearch';
import { useCaseStudy } from '@/features/lesson/activities/case-studies/hooks/useCaseStudy';
import { useMindMap } from '@/features/lesson/activities/mind-maps/hooks/useMindMap';
import {
  detectVideoDuration,
  formatDuration,
  parseDurationString,
} from '@/features/lesson/video-player/utils/detectVideoDuration';
import { UnlockCountdown } from '@/features/lesson/video-player/components/UnlockCountdown';
import { WatchProgressBar } from '@/features/lesson/video-player/components/WatchProgressBar';
import { LockedVideoPlayer } from '@/features/lesson/video-player/components/LockedVideoPlayer';
import { LessonHeader } from '@/features/lesson/components/LessonHeader';
import { useAutoHideControls } from '@/features/lesson/video-player/hooks/useAutoHideControls';
import { usePlayerFullscreen } from '@/features/lesson/video-player/hooks/usePlayerFullscreen';
import type { VideoSession } from '@/domain/video-player/types';

const authValue: AuthContextProps = {
  user: {
    id: 'u1',
    name: 'Maria',
    email: 'maria@example.com',
    role: 'recantiano',
    created_at: '2025-01-01T00:00:00Z',
  },
  authProviders: ['password'],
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

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
);

describe('Lesson Hooks, Video Player & Header', () => {
  it('useQuiz, useFlashcardDeck, useCrossword, useWordSearch, useCaseStudy e useMindMap carregam e submetem via DI', async () => {
    const fakeQuizService = {
      getShuffledForLesson: async () => ({
        quiz: {
          id: 'q1',
          lesson_id: 'l1',
          title: 'Q',
          passing_score: 70,
          questions: [],
          created_by: 'u',
          created_at: '',
        },
        order: ['1'],
        questions: [],
      }),
      getShuffled: async () => null,
      hasPassed: async () => false,
      hasAttempted: async () => false,
      getLatestResult: async () => null,
      submit: async () => ({
        attempt: {
          id: 'a1',
          quiz_id: 'q1',
          user_id: 'u1',
          answers: {},
          score: 100,
          passed: true,
          created_at: '',
        },
        scoreDetail: { score: 100, earnedPoints: 1, totalPoints: 1, passed: true, detail: [] },
        persisted: true,
      }),
    };
    const { result: quizRes } = renderHook(
      () => useQuiz({ lessonId: 'l1', service: fakeQuizService as never }),
      { wrapper },
    );
    await waitFor(() => expect(quizRes.current.loading).toBe(false));
    await act(async () => {
      await quizRes.current.submit({});
    });
    expect(quizRes.current.passed).toBe(true);
    act(() => quizRes.current.restart());
    expect(quizRes.current.result).toBeNull();

    const fakeFcService = {
      getDeckByLesson: async () => ({
        id: 'd1',
        lesson_id: 'l1',
        title: 'D',
        cards: [],
        created_by: 'u',
        created_at: '',
      }),
      getDeck: async () => null,
      hasReviewed: async () => false,
      getLatestResult: async () => null,
      submitReview: async () => ({ correctCount: 1, totalCount: 1, score: 100, persisted: true }),
    };
    const { result: fcRes } = renderHook(
      () => useFlashcardDeck({ lessonId: 'l1', service: fakeFcService as never }),
      { wrapper },
    );
    await waitFor(() => expect(fcRes.current.loading).toBe(false));
    await act(async () => {
      await fcRes.current.submit({});
    });
    expect(fcRes.current.reviewed).toBe(true);

    const fakeCwService = {
      getByLesson: async () => ({
        id: 'c1',
        lesson_id: 'l1',
        title: 'C',
        size: 2,
        grid: ['AB', '  '],
        entries: [{ number: 1, direction: 'across', row: 0, col: 0, clue: 'x', answer: 'AB' }],
        created_by: 'u',
        created_at: '',
      }),
      getById: async () => null,
      getLatestResult: async () => null,
      submitResult: async () => ({ persisted: true, result: { score: 100 } }),
    };
    const { result: cwRes } = renderHook(
      () => useCrossword({ lessonId: 'l1', service: fakeCwService as never }),
      { wrapper },
    );
    await waitFor(() => expect(cwRes.current.loading).toBe(false));
    await act(async () => {
      await cwRes.current.submit([1]);
    });
    expect(cwRes.current.result?.score).toBe(100);

    const fakeWsService = {
      getByLesson: async () => ({
        id: 'w1',
        lesson_id: 'l1',
        title: 'W',
        size: 2,
        words: ['FE'],
        clues: [],
        grid: ['FE', 'AB'],
        placements: [],
        created_by: 'u',
        created_at: '',
      }),
      getById: async () => null,
      getLatestResult: async () => null,
      submitResult: async () => ({ persisted: true, result: { score: 100 } }),
    };
    const { result: wsRes } = renderHook(
      () => useWordSearch({ lessonId: 'l1', service: fakeWsService as never }),
      { wrapper },
    );
    await waitFor(() => expect(wsRes.current.loading).toBe(false));
    act(() => wsRes.current.markFound('FE'));
    await act(async () => {
      await wsRes.current.submit();
    });
    expect(wsRes.current.result?.score).toBe(100);

    const fakeCsService = {
      getByLesson: async () => ({
        id: 'cs1',
        lesson_id: 'l1',
        title: 'CS',
        start_node_id: 'n1',
        nodes: {
          n1: {
            id: 'n1',
            text: 'Inicio',
            choices: [{ id: 'go', label: 'Avançar', next_node_id: 'n2' }],
          },
          n2: { id: 'n2', text: 'Fim', is_end: true },
        },
        created_by: 'u',
        created_at: '',
      }),
      getById: async () => null,
      hasRun: async () => false,
      submitRun: async () => ({ persisted: true }),
    };
    const { result: csRes } = renderHook(
      () => useCaseStudy({ lessonId: 'l1', service: fakeCsService as never }),
      { wrapper },
    );
    await waitFor(() => expect(csRes.current.loading).toBe(false));
    act(() => csRes.current.choose('go'));
    expect(csRes.current.isEnd).toBe(true);
    await act(async () => {
      await csRes.current.finish();
    });
    expect(csRes.current.alreadyRun).toBe(true);

    const fakeMmService = {
      getTemplateByLesson: async () => ({
        id: 'mm1',
        lesson_id: 'l1',
        title: 'M',
        nodes: {},
        edges: {},
        positions: {},
        created_by: 'u',
        created_at: '',
      }),
      getTemplate: async () => null,
      loadForStudent: async () => ({ nodes: {}, edges: {}, positions: {} }),
      saveStudent: async () => ({ id: 'st1' }),
    };
    const { result: mmRes } = renderHook(
      () => useMindMap({ lessonId: 'l1', service: fakeMmService as never }),
      { wrapper },
    );
    await waitFor(() => expect(mmRes.current.loading).toBe(false));
    await act(async () => {
      await mmRes.current.save({
        nodes: { n1: { id: 'n1', label: 'Raiz', is_root: true } },
        edges: {},
        positions: {},
      });
    });
    expect(Object.keys(mmRes.current.state?.nodes ?? {})).toHaveLength(1);
  });

  it('detectVideoDuration, useAutoHideControls, usePlayerFullscreen, UnlockCountdown, WatchProgressBar, LockedVideoPlayer e LessonHeader', async () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(125)).toBe('2:05');
    expect(formatDuration(3665)).toBe('1:01:05');
    expect(parseDurationString('')).toBeNull();
    expect(parseDurationString('abc')).toBeNull();
    expect(parseDurationString('45')).toBe(45);
    expect(parseDurationString('2:30')).toBe(150);
    expect(parseDurationString('1:02:03')).toBe(3723);

    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => ({ durationSeconds: 240 }),
    })) as unknown as typeof fetch;
    try {
      expect(await detectVideoDuration('https://youtu.be/dQw4w9WgXcQ')).toBe(240);
    } finally {
      globalThis.fetch = prevFetch;
    }

    const { result: ctrlRes } = renderHook(() =>
      useAutoHideControls({ enabled: true, delayMs: 5000 }),
    );
    expect(ctrlRes.current.visible).toBe(true);
    act(() => ctrlRes.current.hide());
    expect(ctrlRes.current.visible).toBe(false);
    act(() => ctrlRes.current.show());
    expect(ctrlRes.current.visible).toBe(true);

    const div = document.createElement('div');
    const ref = { current: div };
    const { result: fsRes } = renderHook(() => usePlayerFullscreen(ref));
    expect(fsRes.current.isFullscreen).toBe(false);
    await act(async () => {
      fsRes.current.toggle();
    });
    expect(fsRes.current.isPseudo).toBe(true);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(fsRes.current.isPseudo).toBe(false);

    const session: VideoSession = {
      userId: 'u1',
      lessonId: 'l1',
      durationSeconds: 100,
      watchSeconds: 40,
      watchPercent: 40,
      lastPositionSeconds: 20,
      minWatchPercent: 80,
      minWatchSeconds: 80,
    };

    const futureIso = new Date(Date.now() + 3_600_000).toISOString();
    const pastIso = new Date(Date.now() - 10_000_000).toISOString();

    render(
      <div>
        <UnlockCountdown startedAt={futureIso} unlockAfterHours={2} />
        <UnlockCountdown startedAt={pastIso} unlockAfterHours={1} />
        <WatchProgressBar
          watchPercent={90}
          watchSeconds={90}
          minWatchPercent={80}
          lastPositionSeconds={50}
          durationSeconds={100}
        />
        <LockedVideoPlayer
          videoUrl="https://cdn.example.com/aula.mp4"
          session={session}
          onTick={() => {}}
        />
        <LessonHeader
          track={{
            id: 't1',
            title: 'Trilha 1',
            description: '',
            type: 'formation',
            required_roles: [],
            module_ids: ['m1'],
            age_rating: 'L',
            is_published: true,
            order: 0,
            created_at: '',
          }}
          module={{
            id: 'm1',
            track_id: 't1',
            title: 'Módulo 1',
            description: '',
            lesson_ids: ['l1'],
            order: 0,
            created_at: '',
          }}
          lesson={{
            id: 'l1',
            module_id: 'm1',
            title: 'Aula 1',
            description: 'Introdução',
            order: 0,
            video_url: '',
            video_duration_seconds: 100,
            min_watch_percent: 80,
            unlock_after_hours: 2,
            requires_reflection: false,
            requires_quiz: false,
            requires_forum_post: false,
            material_ids: [],
            highlight_quotes: [],
            components: [],
            created_at: '',
          }}
          progress={{
            id: 'p1',
            user_id: 'u1',
            track_id: 't1',
            module_id: 'm1',
            lesson_id: 'l1',
            status: 'in_progress',
            video_watch_percent: 40,
            video_watch_seconds: 40,
            video_last_position_seconds: 40,
            video_completed_at: futureIso,
            reflection_submitted: false,
            quiz_passed: false,
            forum_post_made: false,
            created_at: '',
            updated_at: '',
          }}
          unlock={{ isUnlocked: false, blockedBy: ['time_lock'] }}
        />
      </div>,
    );

    expect(screen.getByText('Próxima etapa disponível.')).toBeInTheDocument();
    expect(screen.getAllByText('Aula 1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Travada/i)).toBeInTheDocument();
  });
});
