import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import RolesTab from '@/features/admin/components/RolesTab';
import UsersTab from '@/features/admin/components/UsersTab';
import ContentTab from '@/features/admin/components/ContentTab';
import PageTab from '@/features/admin/components/PageTab';
import AppearanceTab from '@/features/admin/components/AppearanceTab';
import EmailTab from '@/features/admin/components/EmailTab';
import { useForumHome } from '@/features/community/components/ForumHome/hooks/useForumHome';
import { CategoryManager } from '@/features/community/components/CategoryManager';
import { PollComposer } from '@/features/community/components/PollComposer';
import { WallPostCard } from '@/features/community/components/WallPostCard';
import { QuickPoll } from '@/features/community/components/QuickPoll';
import type { PermissionsConfig } from '@/entities/PermissionsConfig';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { Material } from '@/entities/Material';
import type { CommunityCategory, CommunityPost } from '@/domain/community/types';

describe('Wave 10B — features/admin & features/community', () => {
  it('RolesTab, UsersTab e ContentTab gerenciam papéis, usuários e materiais via DI', async () => {
    let rolesDb: PermissionsConfig[] = [
      { id: 'admin', display_name: 'Administrador', features: ['*'] },
    ];
    const rRoles = render(
      <RolesTab
        confirmFn={() => true}
        permissionsService={{
          list: async () => rolesDb,
          update: async (id, patch) => {
            const exists = rolesDb.some((r) => r.id === id);
            const updated: PermissionsConfig = {
              id,
              features: patch.features ?? [],
              display_name: patch.display_name,
            };
            rolesDb = exists
              ? rolesDb.map((r) => (r.id === id ? { ...r, ...patch } : r))
              : [...rolesDb, updated];
            return rolesDb.find((r) => r.id === id) ?? updated;
          },
          create: async (role) => {
            const created: PermissionsConfig & { id: string } = {
              id: role.display_name || 'custom',
              ...role,
            };
            rolesDb = [...rolesDb, created];
            return created;
          },
          delete: async (id) => {
            rolesDb = rolesDb.filter((r) => r.id !== id);
          },
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Administrador')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Novo Grupo/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex: coordenador_eventos'), {
      target: { value: 'coordenador' },
    });
    fireEvent.change(screen.getByPlaceholderText('Ex: Coordenador de Eventos'), {
      target: { value: 'Coordenador' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Criar Grupo/i }));
    await waitFor(() => expect(screen.getByText('Coordenador')).toBeInTheDocument());
    rRoles.unmount();

    const usersDb: FirebaseUser[] = [
      {
        id: 'u1',
        name: 'Ana Silva',
        email: 'ana@recanto.org',
        role: 'missionario',
        created_at: '',
      },
    ];
    const rUsers = render(
      <UsersTab
        deps={{
          confirmFn: () => true,
          listRolesFn: async () => rolesDb,
          userEntity: {
            list: async () => usersDb,
            create: async (d) => ({ id: 'u2', ...d, created_at: '' }) as FirebaseUser,
            update: async () => ({ ...usersDb[0] }),
            delete: async () => {},
          },
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Ana Silva')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('Buscar membros...'), {
      target: { value: 'Ana' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Missio' }));
    expect(screen.getByText('Ana Silva')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Excluir'));
    rUsers.unmount();

    const matsDb: Material[] = [
      {
        id: 'm1',
        title: 'Apostila Luz',
        type: 'text',
        category: 'Formação',
        authorized_roles: ['missionario'],
      },
    ];
    const rContent = render(
      <ContentTab
        deps={{
          confirmFn: () => true,
          materialEntity: {
            list: async () => matsDb,
            create: async (d) => ({ id: 'm2', title: d.title ?? '' }) as Material,
            update: async (_id, d) => ({ id: 'm1', title: d.title ?? '' }) as Material,
            delete: async () => {},
          },
          dialogDeps: {
            uploadFile: async () => ({ success: true, url: 'https://cdn.example.com/a.pdf' }),
            createMaterial: async (d) => ({ id: 'm2', title: d.title ?? '' }) as Material,
            updateMaterial: async (_id, d) => ({ id: 'm1', title: d.title ?? '' }) as Material,
          },
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Apostila Luz')).toBeInTheDocument());
    fireEvent.click(screen.getByTitle('Editar'));
    await waitFor(() => expect(screen.getByText('Editar Conteúdo')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    rContent.unmount();
  }, 15000);

  it('PageTab, AppearanceTab e EmailTab atualizam configurações via DI', async () => {
    const rPage = render(
      <PageTab
        fetchFn={
          (async () => ({
            ok: true,
            json: async () => ({
              heroMission: {
                title: 'Missão',
                description: '',
                buttonText: 'Ir',
                buttonLink: '/',
                backgroundImage: '',
              },
              about: { title: 'Sobre', description: '', image: '' },
              projects: [],
              communityFeedbacks: [],
            }),
          })) as unknown as typeof fetch
        }
      />,
    );
    await waitFor(() =>
      expect(screen.getByText('Conteúdo da Página Principal')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    rPage.unmount();

    const rApp = render(
      <AppearanceTab
        configService={{
          getGlobalConfig: async () => ({
            id: 'global',
            dashboard_theme_light: 'recanto-light',
            dashboard_theme_dark: 'recanto-dark',
            updated_at: '',
          }),
          updateGlobalConfig: async () => {},
        }}
      />,
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Salvar Aparência|Salvar/i })).toBeInTheDocument(),
    );
    rApp.unmount();

    const rEmail = render(
      <EmailTab
        fetchFn={
          (async (url: RequestInfo | URL) => {
            const u = String(url);
            if (u.includes('email-config')) {
              return {
                ok: true,
                json: async () => ({ email: 'a@b.org', name: 'A', provider: 'gmail' }),
              } as Response;
            }
            return { ok: true, json: async () => ({ connected: false }) } as Response;
          }) as unknown as typeof fetch
        }
      />,
    );
    await waitFor(() => expect(screen.getByText('Configurações de E-mail')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Salvar Configurações|Salvar/i }));
    rEmail.unmount();
  });

  it('useForumHome, CategoryManager, PollComposer, WallPostCard e QuickPoll operam sem mocks', async () => {
    const cats: CommunityCategory[] = [
      { id: 'c1', name: 'Oração', slug: 'oracao', order: 1, created_by: 'u1', created_at: '' },
    ];
    const post: CommunityPost = {
      id: 'p1',
      kind: 'forum',
      title: 'Partilha Diária',
      body: 'Deus seja louvado',
      visibility: { scope: 'course', track_id: 't1' } as never,
      category_id: 'c1',
      created_by: 'u1',
      created_by_name: 'Maria Clara',
      created_at: '2026-01-01T10:00:00Z',
    };
    const pollPost: CommunityPost = {
      ...post,
      id: 'poll-1',
      kind: 'poll',
      title: 'Melhor horário?',
      poll_options: [
        { id: 'o1', label: '19h' },
        { id: 'o2', label: '20h' },
      ],
    };

    const { result, unmount: unmountForum } = renderHook(() =>
      useForumHome({
        scope: { scope: 'global' },
        deps: {
          categoriesService: { listCategories: async () => cats },
          feedService: {
            listAllAggregated: async () => [post, pollPost],
            listByScope: async () => [post, pollPost],
          },
          getPostById: async () => post,
        },
      }),
    );
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.pollsCount).toBe(1);
    expect(result.current.virtualCourseCategories).toHaveLength(1);
    act(() => result.current.navigateToCategory(result.current.virtualPollsCategory));
    expect(result.current.view).toBe('category');
    act(() => result.current.navigateToPost(post));
    expect(result.current.view).toBe('post');
    act(() => result.current.closeComposer());
    unmountForum();

    let catsDb = [...cats];
    const rCat = render(
      <CategoryManager
        userId="u1"
        service={{
          listCategories: async () => catsDb,
          saveCategory: async (input) => {
            const c: CommunityCategory = {
              id: input.id ?? 'c2',
              name: input.name,
              slug: input.name.toLowerCase(),
              order: input.order ?? 0,
              created_by: input.created_by,
              created_at: '',
            };
            catsDb = [...catsDb, c];
            return c;
          },
          deleteCategory: async (id) => {
            catsDb = catsDb.filter((c) => c.id !== id);
          },
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Oração')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex.: Dúvidas, Testemunhos, Enquetes'), {
      target: { value: 'Estudo Bíblico' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByText('Estudo Bíblico')).toBeInTheDocument());
    rCat.unmount();

    const voted: string[] = [];
    const rCommunity = render(
      <div>
        <WallPostCard
          post={post}
          userId="u1"
          userName="Ana"
          postDeps={{
            postRepo: { get: async () => post },
            service: {
              listReplies: async () => [
                {
                  id: 'r1',
                  post_id: 'p1',
                  body: 'Amém!',
                  created_by: 'u2',
                  created_by_name: 'José',
                  created_at: '2026-01-01T11:00:00Z',
                },
              ],
            },
          }}
        />
        <QuickPoll
          post={pollPost}
          userId="u1"
          pollDeps={{
            postRepo: { get: async () => pollPost },
            voteRepo: {
              subscribeToPoll: (_id, cb) => {
                cb([{ id: 'v1', poll_id: 'poll-1', user_id: 'u2', option_id: 'o1', voted_at: '' }]);
                return () => {};
              },
            },
            service: {
              castVote: async (_p, _u, opt) => {
                voted.push(opt);
              },
            },
          }}
        />
        <PollComposer
          visibility={{ scope: 'global' }}
          userId="u1"
          userName="Ana"
          lockedCategoryId="c1"
          service={{
            createPost: async (input) => ({ ...pollPost, title: input.title }),
            listCategories: async () => cats,
          }}
        />
      </div>,
    );

    await waitFor(() => expect(screen.getByText('Amém!')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /20h/i }));
    await waitFor(() => expect(voted).toEqual(['o2']));
    rCommunity.unmount();
  });
});
