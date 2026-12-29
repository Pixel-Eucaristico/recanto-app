import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { MainContentView } from '@/app/(app)/app/dashboard/main-content/_MainContentView';
import {
  MyForumActivityView,
  formatActivityRelative,
} from '@/app/(app)/app/dashboard/forum/my-activity/_MyForumActivityView';
import { FormatorStudentDetailView } from '@/app/(app)/app/dashboard/formator/students/[uid]/_FormatorStudentDetailView';
import { AdminFormationView } from '@/app/(app)/app/dashboard/admin/formation/_AdminFormationView';
import { FollowUpView } from '@/app/(app)/app/dashboard/follow-up/_FollowUpView';
import { ChallengesView } from '@/app/(app)/app/dashboard/challenges/_ChallengesView';
import { TrackPageView } from '@/app/(app)/app/dashboard/formation/[trackId]/_TrackPageView';
import { FormatorApprovalsView } from '@/app/(app)/app/dashboard/formator/approvals/_FormatorApprovalsView';
import type { MainPageContent } from '@/types/main-content';
import type { FormationTrack, FormationModule, FormationLesson } from '@/domain/formation/types';
import type { TrackEnrollmentRequest } from '@/domain/enrollment/types';

function makeRouter(): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };
}

function makeAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: {
      id: 'u1',
      name: 'Maria Formadora',
      email: 'maria@recanto.org',
      role: 'admin',
      created_at: '2025-01-01T00:00:00.000Z',
    },
    authProviders: ['google.com'],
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
    ...overrides,
  };
}

function wrap(ui: React.ReactElement, authOverrides: Partial<AuthContextProps> = {}) {
  return (
    <AppRouterContext.Provider value={makeRouter()}>
      <AuthContext.Provider value={makeAuth(authOverrides)}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>
  );
}

describe('Wave 9 — Dashboard Group A Views', () => {
  it('MainContentView carrega, edita hero/feedbacks/projects/evangelization e salva', async () => {
    const initialContent: MainPageContent = {
      heroMission: {
        title: 'Recanto Inicial',
        description: 'Desc',
        buttonText: 'Entrar',
        buttonLink: '/app',
        backgroundImage: '/hero.jpg',
      },
      communityFeedbacks: [
        {
          id: 1,
          name: 'João',
          role: 'Membro',
          avatar: '/a.jpg',
          comment: 'Ótimo',
          date: 'Jan 2026',
        },
      ],
      projects: [
        { id: 1, title: 'Projeto 1', description: 'Desc P', image: '/p.jpg', category: 'formacao' },
      ],
      evangelization: [
        { id: 1, title: 'Ev 1', description: 'Desc Ev', icon: 'BookOpen', audience: 'Jovens' },
      ],
    };
    let putCalled = 0;
    const { unmount } = render(
      wrap(
        <MainContentView
          deps={{
            fetchFn: (async (_u: string, init?: RequestInit) => {
              if (init?.method === 'PUT') {
                putCalled++;
                return { ok: true, json: async () => ({}) };
              }
              return { ok: true, json: async () => initialContent };
            }) as unknown as typeof fetch,
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByDisplayValue('Recanto Inicial')).toBeInTheDocument());
    fireEvent.change(screen.getByDisplayValue('Recanto Inicial'), {
      target: { value: 'Recanto Vivo' },
    });
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Feedbacks da Comunidade' }), {
      button: 0,
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Feedbacks da Comunidade' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Adicionar Feedback/i })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Feedback/i }));
    fireEvent.click(screen.getByLabelText('Excluir feedback 1'));

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Nossos Projetos' }), { button: 0 });
    fireEvent.click(screen.getByRole('tab', { name: 'Nossos Projetos' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Adicionar Projeto/i })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Projeto/i }));
    fireEvent.click(screen.getByLabelText('Excluir projeto 1'));

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Nossa Evangelização' }), { button: 0 });
    fireEvent.click(screen.getByRole('tab', { name: 'Nossa Evangelização' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Adicionar Evangelização/i })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Evangelização/i }));
    fireEvent.click(screen.getByLabelText('Excluir evangelização 1'));

    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => expect(putCalled).toBe(1));
    unmount();
  });

  it('MyForumActivityView cobre posts, respostas, abas, busca, paginação e formatActivityRelative', async () => {
    const now = new Date('2026-05-10T12:00:00Z').getTime();
    expect(formatActivityRelative('2026-05-10T10:00:00Z', now)).toBe('hoje');
    expect(formatActivityRelative('2026-05-09T10:00:00Z', now)).toBe('ontem');
    expect(formatActivityRelative('2026-05-07T10:00:00Z', now)).toContain('dias atrás');
    expect(formatActivityRelative('2026-01-01T10:00:00Z', now)).toContain('2026');

    const { unmount } = render(
      wrap(
        <MyForumActivityView
          deps={{
            nowMs: () => now,
            postRepo: {
              findByUserPaginated: async (_u, _l, cursor) =>
                cursor === null
                  ? {
                      items: [
                        {
                          id: 'p1',
                          kind: 'forum',
                          visibility: { scope: 'global' as const },
                          title: 'Partilha de Oração',
                          body: 'Corpo 1',
                          created_by: 'u1',
                          created_by_name: 'Maria',
                          author_id: 'u1',
                          author_name: 'Maria',
                          is_pinned: false,
                          is_locked: false,
                          replies_count: 1,
                          created_at: '2026-05-10T09:00:00Z',
                        },
                      ],
                      nextCursor: 'c2',
                    }
                  : {
                      items: [
                        {
                          id: 'p2',
                          kind: 'forum',
                          visibility: { scope: 'global' as const },
                          title: 'Segundo Post',
                          body: '',
                          created_by: 'u1',
                          created_by_name: 'Maria',
                          author_id: 'u1',
                          author_name: 'Maria',
                          is_pinned: false,
                          is_locked: false,
                          replies_count: 0,
                          created_at: '2026-05-08T09:00:00Z',
                        },
                      ],
                      nextCursor: null,
                    },
            },
            replyRepo: {
              findByUserPaginated: async () => ({
                items: [
                  {
                    id: 'r1',
                    post_id: 'p1',
                    body: 'Amém irmão!',
                    created_by: 'u1',
                    created_by_name: 'Maria',
                    author_id: 'u1',
                    author_name: 'Maria',
                    created_at: '2026-05-10T10:00:00Z',
                  },
                ],
                nextCursor: null,
              }),
            },
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByText('Partilha de Oração')).toBeInTheDocument());
    expect(screen.getByText('Amém irmão!')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Carregar mais posts/i }));
    await waitFor(() => expect(screen.getByText('Segundo Post')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: /Respostas/i }));
    expect(screen.queryByText('Segundo Post')).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Buscar nos meus posts/i), {
      target: { value: 'inexistente' },
    });
    expect(screen.getByText(/Nada encontrado/i)).toBeInTheDocument();
    unmount();
  });

  it('FormatorStudentDetailView e AdminFormationView cobrem jornada, módulos e aulas', async () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Discipulado',
      description: 'Desc',
      type: 'formation',
      required_roles: [],
      module_ids: ['m1'],
      age_rating: 'L',
      is_published: true,
      order: 1,
      created_at: '',
    };

    const { unmount: uDetail } = render(
      wrap(
        <FormatorStudentDetailView
          studentId="s1"
          deps={{
            formatorSvc: {
              getStudentDetail: async () => ({
                student: {
                  id: 's1',
                  name: 'Pedro Aluno',
                  email: 'pedro@recanto.org',
                  role: 'recantiano',
                  created_at: '',
                },
                tracks: [track],
                progressesByTrack: new Map([
                  [
                    't1',
                    [
                      {
                        id: 'pr1',
                        user_id: 's1',
                        lesson_id: 'l1',
                        module_id: 'm1',
                        track_id: 't1',
                        status: 'completed',
                        video_watch_seconds: 120,
                        video_watch_percent: 100,
                        video_last_position_seconds: 120,
                        reflection_submitted: true,
                        quiz_passed: true,
                        forum_post_made: true,
                        created_at: '',
                        updated_at: '2026-05-01T00:00:00Z',
                      },
                    ],
                  ],
                ]),
                lessonCounts: new Map([['t1', 2]]),
              }),
            },
            lessonRepo: {
              findByIds: async () => [
                {
                  id: 'l1',
                  module_id: 'm1',
                  title: 'Aula Inaugural',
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
                  book_citations: [{ book_id: 'b1' }],
                  created_at: '',
                },
              ],
            },
            bookProgressRepo: {
              findByUser: async () => [
                {
                  id: 'bp1',
                  user_id: 's1',
                  book_id: 'b1',
                  book_title: 'Filoteia',
                  last_chapter_order: 1,
                  percent: 100,
                  completed_at: '2026-05-02T00:00:00Z',
                  updated_at: '2026-05-02T00:00:00Z',
                  created_at: '',
                },
              ],
            },
            bookRepo: {
              get: async () => ({
                id: 'b1',
                title: 'Filoteia',
                category_ids: [],
                tags: [],
                required_roles: [],
                age_rating: 'L',
                is_published: true,
                spoiler_mode: 'open',
                created_by: 'u1',
                created_at: '',
              }),
            },
            renderActivityTimeline: () => <div>Timeline Stub</div>,
            renderWritingsSection: () => <div>Writings Stub</div>,
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText('Aula Inaugural')).toBeInTheDocument());
    expect(screen.getByText('Filoteia')).toBeInTheDocument();
    uDetail();

    const mod: FormationModule = {
      id: 'm1',
      track_id: 't1',
      title: 'Módulo 1',
      description: '',
      order: 1,
      lesson_ids: ['l1'],
      created_at: '',
    };
    const lesson: FormationLesson = {
      id: 'l1',
      module_id: 'm1',
      title: 'Aula 1',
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
    };
    const { unmount: uAdm } = render(
      wrap(
        <AdminFormationView
          deps={{
            useTracksAdminHook: () => ({
              tracks: [track],
              loading: false,
              saving: false,
              error: null,
              reload: async () => {},
              save: async () => track,
              remove: async () => {},
            }),
            useModulesAdminHook: () => ({
              modules: [mod],
              loading: false,
              saving: false,
              error: null,
              reload: async () => {},
              save: async () => mod,
              remove: async () => {},
            }),
            useLessonsAdminHook: () => ({
              lessons: [lesson],
              loading: false,
              saving: false,
              error: null,
              reload: async () => {},
              save: async () => lesson,
              remove: async () => {},
            }),
            syncGrantsFn: async () => {},
            renderTrackTypeManager: () => <div>Tipos Gerenciados</div>,
          }}
        />,
      ),
    );
    expect(screen.getByText('Discipulado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tipos/i }));
    expect(screen.getByText('Tipos Gerenciados')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Voltar para trilhas/i }));
    fireEvent.click(screen.getByRole('button', { name: /Nova trilha/i }));
    expect(screen.getByRole('button', { name: /Cancelar/i })).toBeInTheDocument();
    uAdm();
  });

  it('FollowUpView, ChallengesView, TrackPageView e FormatorApprovalsView cobrem interações', async () => {
    const { unmount: uFollow } = render(
      wrap(
        <FollowUpView
          deps={{
            userSvc: {
              list: async () => [
                {
                  id: 'rec-1',
                  name: 'Lucas',
                  email: 'lucas@r.o',
                  role: 'recantiano',
                  missionario_responsavel_id: 'm1',
                  created_at: '',
                },
              ],
              get: async () => null,
            },
            acompanhamentoSvc: {
              getByRecantiano: async () => [
                {
                  id: 'a1',
                  recantiano_id: 'rec-1',
                  missionario_id: 'm1',
                  date: '2026-05-01T10:00:00Z',
                  tipo: 'conversa',
                  observacoes: 'Tudo em paz',
                  progresso: 'intermediario',
                  created_at: '2026-05-01T10:00:00Z',
                },
              ],
              create: async (d) => ({ id: 'a2', ...d }),
            },
          }}
        />,
        {
          user: {
            id: 'm1',
            name: 'Ir. Ana',
            email: 'ana@r.o',
            role: 'missionario',
            created_at: '',
          },
        },
      ),
    );
    await waitFor(() => expect(screen.getByText('Tudo em paz')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText(/Escreva uma mensagem/i), {
      target: { value: 'Deus abençoe' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar Mensagem/i }));
    await waitFor(() => expect(screen.getByText('Deus abençoe')).toBeInTheDocument());
    uFollow();

    const { unmount: uChal } = render(
      wrap(
        <ChallengesView
          deps={{
            desafioApi: {
              list: async () => [
                { id: 'd1', title: 'Visitar enfermos', description: 'Caridade', pontos: 30 },
              ],
            },
            registroApi: {
              filter: async () => [],
              create: async (d) => ({
                id: 'dr1',
                recantiano_id: d.recantiano_id ?? 'u1',
                desafio_id: d.desafio_id ?? 'd1',
                ...d,
              }),
            },
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText('Visitar enfermos')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Aceitar Desafio/i }));
    fireEvent.change(screen.getByPlaceholderText(/Partilhe sua experiência/i), {
      target: { value: 'Foi edificante' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Completar Desafio/i }));
    await waitFor(() => expect(screen.getByText(/Desafio Concluído/i)).toBeInTheDocument());
    uChal();

    let enrolledStatus: TrackEnrollmentRequest | null = null;
    const { unmount: uTrack } = render(
      wrap(
        <TrackPageView
          trackId="t1"
          deps={{
            useTrackHook: () => ({
              loading: false,
              error: null,
              reload: async () => {},
              data: {
                track: {
                  id: 't1',
                  title: 'Vocacional',
                  description: 'Trilha 1',
                  type: 'vocacional',
                  required_roles: [],
                  module_ids: [],
                  requires_formator_approval: true,
                  age_rating: 'L',
                  is_published: true,
                  order: 1,
                  created_at: '',
                },
                modules: [],
                completedLessons: 1,
                totalLessons: 2,
              },
            }),
            enrollmentSvc: {
              getRequestStatus: async () => enrolledStatus,
              hasPrerequisitesMet: async () => true,
              request: async (userId, trackId, note) => {
                enrolledStatus = {
                  id: 'en1',
                  user_id: userId,
                  track_id: trackId,
                  status: 'pending',
                  request_note: note,
                  requested_at: '2026-05-01T10:00:00Z',
                };
                return enrolledStatus;
              },
            },
          }}
        />,
        {
          user: { id: 'u2', name: 'Aluno', email: 'a@r.o', role: 'recantiano', created_at: '' },
          can: () => false,
        },
      ),
    );
    await waitFor(() => expect(screen.getAllByText('Vocacional').length).toBeGreaterThanOrEqual(1));
    fireEvent.click(screen.getByRole('button', { name: /Solicitar acesso/i }));
    await waitFor(() => expect(screen.getByText(/Solicitação pendente/i)).toBeInTheDocument());
    uTrack();

    let pendingList: TrackEnrollmentRequest[] = [
      {
        id: 'req-1',
        user_id: 'u2',
        user_name: 'José',
        track_id: 't1',
        track_title: 'Vocacional',
        status: 'pending',
        request_note: 'Quero iniciar',
        requested_at: '2026-05-01T10:00:00Z',
      },
    ];
    const { unmount: uApp } = render(
      wrap(
        <FormatorApprovalsView
          deps={{
            enrollmentSvc: {
              listPendingForFormator: async () => pendingList,
              approve: async () => {
                pendingList = [];
                return null;
              },
              reject: async () => null,
            },
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText(/José → Vocacional/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Aprovar' }));
    await waitFor(() =>
      expect(screen.getByText(/Nenhuma solicitação pendente/i)).toBeInTheDocument(),
    );
    uApp();
  });
});
