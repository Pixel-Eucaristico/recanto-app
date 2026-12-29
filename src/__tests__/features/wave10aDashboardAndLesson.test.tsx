import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { YouTubeProps } from 'react-youtube';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { VideoSession } from '@/domain/video-player/types';
import type { FormationLesson } from '@/domain/formation/types';
import type { LessonComponent } from '@/domain/lesson-components/types';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import {
  type AuthProviderDeps,
  useAuthProvider,
} from '@/features/dashboard/contexts/hooks/useAuthProvider';
import Sidebar from '@/features/dashboard/components/Sidebar';
import DashboardLayout from '@/features/dashboard/components/DashboardLayout';
import { LockedYouTubePlayer } from '@/features/lesson/video-player/components/LockedYouTubePlayer';
import { LessonHistoryDrawer } from '@/features/lesson/components/LessonHistoryDrawer';
import { LessonTabs } from '@/features/lesson/components/LessonTabs';

function makeRouter(): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: async () => true,
    replace: async () => true,
    prefetch: async () => {},
  } as unknown as AppRouterInstance;
}

describe('Wave 10A — features/dashboard & features/lesson core UI', () => {
  beforeAll(() => {
    if (typeof window !== 'undefined' && !window.ResizeObserver) {
      window.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.scrollIntoView) {
      HTMLElement.prototype.scrollIntoView = () => {};
    }
  });

  afterEach(() => {
    localStorage.removeItem('dev_temp_role');
    localStorage.removeItem('lesson-video-captions');
  });

  it('useAuthProvider gerencia sessão, dev_temp_role, permissões e login/logout', async () => {
    jest.useFakeTimers();
    let authCb: ((user: FirebaseUser | null) => void | Promise<void>) | null = null;
    let permsCb: Parameters<NonNullable<AuthProviderDeps['permsSvc']>['onValueChange']>[0] | null =
      null;
    const calls: string[] = [];
    const redirects: string[] = [];

    const adminUser: FirebaseUser = {
      id: 'u1',
      name: 'Admin',
      email: 'admin@example.com',
      role: 'admin',
      created_at: '',
    };

    localStorage.setItem('dev_temp_role', 'formador');

    const { result, unmount } = renderHook(() =>
      useAuthProvider({
        permissionsDelayMs: 10,
        fallbackPermissionsMs: 100,
        redirectFn: (url) => redirects.push(url),
        getCurrentAuthUser: async () => ({
          providerData: [{ providerId: 'password' }],
          getIdToken: async () => 'jwt-123',
        }),
        fetchFn: (async () =>
          ({
            ok: true,
            text: async () => 'ok',
          }) as Response) as unknown as typeof fetch,
        authSvc: {
          onAuthStateChange: (cb) => {
            authCb = cb;
            return () => calls.push('unsub-auth');
          },
          login: async (e) => {
            if (e.startsWith('test-new@')) throw new Error('not found');
            calls.push(`login:${e}`);
            return adminUser;
          },
          register: async (e) => {
            calls.push(`register:${e}`);
            return adminUser;
          },
          loginWithProvider: async (p) => {
            calls.push(`provider:${p}`);
            return adminUser;
          },
          linkGoogleAccount: async () => {
            calls.push('link-google');
          },
          createLocalPassword: async () => {
            calls.push('local-pwd');
          },
          logout: async () => {
            calls.push('logout');
          },
        },
        permsSvc: {
          onValueChange: (cb) => {
            permsCb = cb;
            return () => calls.push('unsub-perms');
          },
        },
      }),
    );

    await act(async () => {
      await authCb?.(adminUser);
    });
    expect(result.current.user?.role).toBe('formador');
    expect(result.current.authProviders).toEqual(['password']);

    act(() => {
      jest.advanceTimersByTime(15);
    });
    act(() => {
      permsCb?.([]);
      permsCb?.([{ id: 'admin', features: ['formation:manage'] } as never]);
    });
    expect(result.current.permissionsLoaded).toBe(true);
    expect(result.current.dynamicPermissions).toEqual({ admin: ['formation:manage'] });

    // Non-admin clears stale dev_temp_role
    await act(async () => {
      await authCb?.({ ...adminUser, role: 'visitante' });
    });
    expect(localStorage.getItem('dev_temp_role')).toBeNull();

    // Sign out callback
    await act(async () => {
      await authCb?.(null);
    });
    expect(result.current.user).toBeNull();

    await act(async () => {
      await result.current.login('a@b.com', '123');
      await result.current.loginWithProvider('google');
      await result.current.linkGoogleAccount();
      await result.current.createLocalPassword('abc');
      await result.current.loginAs('new' as never);
      await result.current.logout();
    });
    expect(redirects).toEqual(['/']);
    expect(calls).toEqual(
      expect.arrayContaining([
        'login:a@b.com',
        'provider:google',
        'link-google',
        'local-pwd',
        'register:test-new@recanto.com',
        'logout',
      ]),
    );

    unmount();
    expect(calls).toContain('unsub-auth');
    expect(calls).toContain('unsub-perms');
    jest.useRealTimers();
  });

  it('Sidebar e DashboardLayout renderizam rotas filtradas e alternam logout', async () => {
    let loggedOut = false;
    const auth: AuthContextProps = {
      user: {
        id: 'u-side',
        name: 'Maria',
        email: 'maria@example.com',
        role: 'admin',
        created_at: '',
      },
      authProviders: ['password'],
      login: async () => {},
      register: async () => {},
      loginWithProvider: async () => {},
      linkGoogleAccount: async () => {},
      createLocalPassword: async () => {},
      loginAs: async () => {},
      logout: async () => {
        loggedOut = true;
      },
      can: () => true,
      loading: false,
      dynamicPermissions: {},
      permissionsLoaded: true,
    };

    const { unmount } = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={auth}>
          <DashboardLayout>
            <div data-testid="dash-body">Conteúdo painel</div>
          </DashboardLayout>
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    expect(screen.getByTestId('dash-body')).toBeInTheDocument();
    expect(screen.getAllByText('Recanto Digital').length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: /Sair/i }));
    expect(loggedOut).toBe(true);
    unmount();

    // Render Sidebar standalone without auth user (empty routes branch)
    const emptyAuth: AuthContextProps = { ...auth, user: null };
    const { unmount: unmount2 } = render(
      <AuthContext.Provider value={emptyAuth}>
        <Sidebar />
      </AuthContext.Provider>,
    );
    expect(screen.getByText('Editar Perfil')).toBeInTheDocument();
    unmount2();
  });

  it('LockedYouTubePlayer + useYouTubeCaptions controlam play, legendas, volume, fullscreen e seek', () => {
    jest.useFakeTimers();
    const ticks: Array<{ currentTime: number; duration: number }> = [];
    let currentTimeVal = 12;
    const playerActions: string[] = [];

    const FakeYouTube: React.ComponentType<YouTubeProps> = ({ onReady, onStateChange }) => {
      React.useEffect(() => {
        const fakePlayer = {
          getDuration: () => 200,
          getCurrentTime: () => currentTimeVal,
          seekTo: (t: number) => {
            currentTimeVal = t;
            playerActions.push(`seek:${Math.round(t)}`);
          },
          playVideo: () => {
            playerActions.push('play');
            onStateChange?.({ data: 1, target: fakePlayer } as never);
          },
          pauseVideo: () => {
            playerActions.push('pause');
            onStateChange?.({ data: 2, target: fakePlayer } as never);
          },
          setVolume: (v: number) => playerActions.push(`vol:${v}`),
          mute: () => playerActions.push('mute'),
          unMute: () => playerActions.push('unmute'),
          loadModule: (m: string) => playerActions.push(`load:${m}`),
          unloadModule: (m: string) => playerActions.push(`unload:${m}`),
          getOption: () => [{ languageCode: 'pt-BR' }],
          setOption: (_m: string, _k: string, v: unknown) =>
            playerActions.push(`setOpt:${JSON.stringify(v)}`),
        };
        onReady?.({ target: fakePlayer } as never);
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return <div data-testid="yt-iframe-stub" />;
    };

    const session: VideoSession = {
      lessonId: 'l1',
      userId: 'u1',
      durationSeconds: 200,
      watchPercent: 85,
      watchSeconds: 170,
      lastPositionSeconds: 10,
      minWatchPercent: 70,
      minWatchSeconds: 120,
      completedAt: '2026-01-01T00:00:00Z',
    };

    const { unmount } = render(
      <LockedYouTubePlayer
        videoId="dQw4w9WgXcQ"
        session={session}
        onTick={(t) => ticks.push(t)}
        PlayerComponent={FakeYouTube}
      />,
    );

    expect(playerActions).toContain('seek:10');

    // Play -> advances tick loop & syncs captions
    fireEvent.click(screen.getAllByRole('button', { name: 'Reproduzir' })[0]);
    act(() => {
      jest.advanceTimersByTime(650);
    });
    expect(ticks.length).toBeGreaterThanOrEqual(1);

    // Captions toggle on -> loads tracklist after 500ms
    fireEvent.click(screen.getByRole('button', { name: /Ativar legendas/i }));
    act(() => {
      jest.advanceTimersByTime(550);
    });
    expect(playerActions).toContain('load:captions');
    expect(playerActions.some((a) => a.includes('pt-BR'))).toBe(true);

    // Mute + Volume slider
    fireEvent.click(screen.getByRole('button', { name: 'Silenciar' }));
    fireEvent.change(screen.getByLabelText('Volume'), { target: { value: '40' } });
    fireEvent.change(screen.getByLabelText('Volume'), { target: { value: '0' } });
    expect(playerActions).toContain('vol:40');
    expect(playerActions).toContain('vol:0');

    // Fullscreen toggle
    fireEvent.click(screen.getByRole('button', { name: /Tela cheia/i }));

    // Pause
    fireEvent.click(screen.getAllByRole('button', { name: 'Pausar' })[0]);
    expect(playerActions).toContain('pause');

    unmount();
    jest.useRealTimers();
  });

  it('LessonHistoryDrawer e LessonTabs cobrem estados e navegação entre abas', async () => {
    const noopPlugin: LessonComponent = {
      kind: 'reflection',
      label: 'Reflexão Teste',
      icon: () => null,
      defaultConfig: {},
      defaultRequired: false,
      EditorComponent: () => null,
      PlayerComponent: () => null,
      ChecklistRowComponent: () => null,
      isCompleted: async () => false,
      summary: () => ({ label: 'Reflexão Teste' }),
    };

    const instance = {
      id: 'inst-1',
      kind: 'reflection' as const,
      order: 1,
      required: true,
      config: {},
    };
    const ctx = {
      userId: 'u1',
      lessonId: 'l1',
      moduleId: 'm1',
      trackId: 't1',
    };

    const { rerender, unmount } = render(
      <LessonHistoryDrawer
        instance={instance}
        ctx={ctx}
        open={true}
        onClose={() => {}}
        pluginOverride={noopPlugin}
      />,
    );
    expect(screen.getByText(/não suporta histórico/i)).toBeInTheDocument();

    let restored = 0;
    const historyPlugin: LessonComponent = {
      ...noopPlugin,
      getHistory: async () => [
        {
          id: 'v1',
          label: 'Versão anterior texto',
          created_at: '2026-01-01T10:00:00Z',
          created_by: 'u1',
          payload: {},
        },
      ],
      restoreVersion: async () => {
        restored += 1;
      },
    };
    const instance2 = { ...instance, id: 'inst-2' };
    rerender(
      <LessonHistoryDrawer
        instance={instance2}
        ctx={ctx}
        open={true}
        onClose={() => {}}
        onRestored={() => {
          restored += 10;
        }}
        pluginOverride={historyPlugin}
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Restaurar/i })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Restaurar/i }));
    await waitFor(() => expect(restored).toBe(11));

    const lesson: FormationLesson = {
      id: 'l1',
      title: 'Aula 1',
      description: 'Desc',
      module_id: 'm1',
      order: 1,
      video_url: 'https://youtu.be/dQw4w9WgXcQ',
      video_duration_seconds: 120,
      min_watch_percent: 50,
      unlock_after_hours: 0,
      requires_reflection: true,
      requires_quiz: true,
      requires_forum_post: true,
      requires_flashcards: true,
      requires_case_study: true,
      requires_word_search: true,
      requires_crossword: true,
      requires_mind_map: true,
      apostila_content: '# Apostila\n\nConteúdo de estudo',
      material_ids: [],
      quiz_id: 'q1',
      highlight_quotes: [{ text: 'Frase marcante', source: 'São Francisco' }],
      practical_activity: 'Prática diária',
      created_at: '',
    };

    render(
      <LessonTabs
        lesson={lesson}
        track={{ id: 't1', title: 'Trilha' }}
        module={{ id: 'm1', title: 'Módulo' }}
        userId="u1"
        userName="Aluno"
        openForumComposerKey={1}
        deps={{
          forumFeedService: {
            listForumPosts: async () => ({ posts: [] }),
            listReplies: async () => [],
            createForumPost: async () => {
              throw new Error('noop');
            },
            toggleLike: async () => {},
            toggleReaction: async () => {},
            deleteForumPost: async () => {},
          } as never,
          reflectionService: {
            getForLesson: async () => null,
            save: async () => ({ id: 'r1' }) as never,
            listHistory: async () => [],
          } as never,
          quizService: {
            get: async () => null,
            listAttempts: async () => [],
          } as never,
          flashcardService: {
            getByLesson: async () => null,
            getProgress: async () => null,
          } as never,
          caseStudyService: {
            getByLesson: async () => null,
            getSession: async () => null,
          } as never,
          wordSearchService: {
            getByLesson: async () => null,
            getAttempt: async () => null,
          } as never,
          crosswordService: {
            getByLesson: async () => null,
            getAttempt: async () => null,
          } as never,
          mindMapService: {
            getByLesson: async () => null,
            getSubmission: async () => null,
          } as never,
        }}
      />,
    );

    // openForumComposerKey=1 opens forum; switch across Apostila and Prática too
    expect(screen.getByRole('tab', { name: /Apostila/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Apostila/i }));
    await waitFor(() => expect(screen.getByText(/Frase marcante/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('tab', { name: /Prática/i }));
    expect(screen.getByText('Prática diária')).toBeInTheDocument();

    unmount();
  }, 15000);
});
