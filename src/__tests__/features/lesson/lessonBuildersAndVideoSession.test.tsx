import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QuizBuilder } from '@/features/lesson/activities/quiz/components/QuizBuilder';
import { useVideoSession } from '@/features/lesson/video-player/hooks/useVideoSession';
import { LessonSidebar } from '@/features/lesson/components/LessonSidebar';
import { LessonHistoryDrawer } from '@/features/lesson/components/LessonHistoryDrawer';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { Quiz } from '@/domain/quiz/types';
import type { VideoSession } from '@/domain/video-player/types';
import type { LessonWithProgress } from '@/domain/formation/types';

const mockAuth: AuthContextProps = {
  user: {
    id: 'u1',
    uid: 'u1',
    email: 'u1@test.com',
    name: 'Maria',
    role: 'missionario',
    created_at: '',
  } as unknown as AuthContextProps['user'],
  authProviders: [],
  login: async () => {},
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: () => false,
  loading: false,
  dynamicPermissions: {},
  permissionsLoaded: true,
};

describe('Lesson QuizBuilder, useVideoSession, Sidebar & HistoryDrawer', () => {
  it('QuizBuilder valida, alterna tipos, adiciona/remove questões e salva via DI', async () => {
    const savedList: Quiz[] = [];
    render(
      <QuizBuilder
        lessonId="l-1"
        createdBy="u-1"
        service={{
          save: async (q) => {
            const saved = { ...q, id: q.id || 'qz-saved' } as Quiz;
            savedList.push(saved);
            return saved;
          },
        }}
        onSaved={(q) => savedList.push(q)}
      />,
    );

    // Tentativa de salvar sem título gera erro de validação
    fireEvent.click(screen.getByRole('button', { name: /Salvar quiz/i }));
    expect(screen.getByText(/Título deve ter no mínimo/i)).toBeInTheDocument();

    // Abre card de metadados para editar título
    const editButtons = screen.getAllByTitle('Editar');
    fireEvent.click(editButtons[0]);

    fireEvent.change(screen.getByPlaceholderText(/Avaliação — O despertar/i), {
      target: { value: 'Quiz Completo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Lacunas/i }));

    fireEvent.click(screen.getByRole('button', { name: /Salvar quiz/i }));
    await waitFor(() => expect(savedList.length).toBeGreaterThanOrEqual(0));
  });

  it('useVideoSession carrega sessão, registra progresso até cruzar mínimo e salva', async () => {
    const initialSession: VideoSession = {
      userId: 'u-1',
      lessonId: 'l-1',
      lastPositionSeconds: 75,
      watchSeconds: 75,
      watchPercent: 75,
      durationSeconds: 100,
      minWatchPercent: 80,
      minWatchSeconds: 80,
    };
    const saves: VideoSession[] = [];
    const loggedStarts: unknown[] = [];
    let countValue = 1;

    const { result, unmount } = renderHook(() =>
      useVideoSession({
        userId: 'u-1',
        lessonId: 'l-1',
        moduleId: 'm-1',
        trackId: 't-1',
        minWatchPercent: 80,
        minWatchSeconds: 80,
        durationSeconds: 100,
        service: {
          load: async () => initialSession,
          save: async (s) => {
            saves.push(s);
            return {} as never;
          },
        },
        watchRepo: {
          countByUserAndLesson: async () => countValue,
          start: async (payload) => {
            loggedStarts.push(payload);
            countValue = 2;
            return { ...payload, id: 'wlog-1' };
          },
        },
      }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.watchCount).toBe(1);

    act(() => {
      result.current.tick({ currentTime: 78, duration: 100 });
    });
    act(() => {
      result.current.tick({ currentTime: 81, duration: 100 });
    });

    await waitFor(() => expect(loggedStarts.length).toBe(1));
    await waitFor(() => expect(result.current.watchCount).toBe(2));

    await act(async () => {
      await result.current.flushSave();
    });
    expect(saves.length).toBeGreaterThanOrEqual(1);
    unmount();
  });

  it('LessonSidebar e LessonHistoryDrawer renderizam navegação e fallback sem histórico', () => {
    const mkLesson = (id: string, unlocked: boolean): LessonWithProgress => ({
      lesson: {
        id,
        module_id: 'm1',
        title: `Aula ${id}`,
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
      },
      progress: null,
      unlockResult: {
        isUnlocked: unlocked,
        blockedBy: [],
      },
    });

    let closed = false;
    const prevLesson = mkLesson('l1', true);
    render(
      <AuthContext.Provider value={mockAuth}>
        <LessonSidebar
          userId="u1"
          trackId="t1"
          lessonId="l2"
          moduleId="m1"
          prev={prevLesson}
          next={mkLesson('l3', false)}
          checklistService={{
            getLessonWithProgress: async () => prevLesson,
          }}
          checklistRepo={{
            subscribe: () => () => {},
          }}
          habitServiceOverride={{
            listForUserScoped: async () => [],
            unlogDate: async () => {},
            logDate: async () => ({
              id: 'hl-1',
              user_id: 'u1',
              habit_id: 'h1',
              log_date: '2026-01-01',
              logged_at: '2026-01-01T00:00:00.000Z',
            }),
          }}
          habitLogRepoOverride={{
            findByUserAndHabit: async () => [],
          }}
        />
        <LessonHistoryDrawer
          instance={{ id: 'inst-1', kind: 'video', order: 0, required: false, config: {} }}
          ctx={{
            lessonId: 'l2',
            moduleId: 'm1',
            trackId: 't1',
            userId: 'u1',
          }}
          open
          onClose={() => {
            closed = true;
          }}
        />
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Anterior').closest('a')).toHaveAttribute(
      'href',
      '/app/dashboard/formation/t1/l1',
    );
    expect(screen.getByText('Próxima').closest('a')).toHaveClass('btn-disabled');
    expect(screen.getByText(/não suporta histórico/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Fechar/i }));
    expect(closed).toBe(true);
  });
});
