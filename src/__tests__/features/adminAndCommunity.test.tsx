import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useAdminEmail } from '@/features/admin/hooks/useAdminEmail';
import { useAdminMaterials } from '@/features/admin/hooks/useAdminMaterials';
import { useAdminPageContent } from '@/features/admin/hooks/useAdminPageContent';
import { useAdminUsers } from '@/features/admin/hooks/useAdminUsers';
import UserFormDialog from '@/features/admin/components/UserFormDialog';
import MaterialFormDialog from '@/features/admin/components/MaterialFormDialog';
import { useCategories } from '@/features/community/hooks/useCategories';
import { useCommunityFeed } from '@/features/community/hooks/useCommunityFeed';
import { useCommunityPost } from '@/features/community/hooks/useCommunityPost';
import { usePoll } from '@/features/community/hooks/usePoll';
import { filterByCategory } from '@/features/community/components/ForumHome/utils/filterByCategory';
import { CategoryCard } from '@/features/community/components/ForumHome/components/CategoryCard';
import { PostsFeed } from '@/features/community/components/ForumHome/components/PostsFeed';
import { PollComposer } from '@/features/community/components/PollComposer';
import { PostComposer } from '@/features/community/components/PostComposer';
import { ReplyComposer } from '@/features/community/components/ReplyComposer';
import type {
  CommunityCategory,
  CommunityPost,
  CommunityReply,
  PollVote,
} from '@/domain/community/types';
import type { Material } from '@/entities/Material';
import type { FirebaseUser } from '@/types/firebase-entities';
import { MessageSquare } from 'lucide-react';

describe('Admin & Community Features', () => {
  it('useAdminEmail, useAdminMaterials, useAdminPageContent e useAdminUsers operam via DI', async () => {
    const emailFetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.includes('email-config') && init?.method === 'PUT') {
        return { ok: true, json: async () => ({}) } as Response;
      }
      if (u.includes('email-config')) {
        return {
          ok: true,
          json: async () => ({ email: 'admin@recanto.org', name: 'Recanto', provider: 'gmail' }),
        } as Response;
      }
      if (u.includes('gmail/status') && init?.method === 'DELETE') {
        return { ok: true, json: async () => ({}) } as Response;
      }
      return { ok: true, json: async () => ({ connected: true }) } as Response;
    }) as typeof fetch;

    const em = renderHook(() => useAdminEmail(emailFetch));
    await waitFor(() => expect(em.result.current.isLoading).toBe(false));
    expect(em.result.current.config.email).toBe('admin@recanto.org');
    await act(async () => {
      expect(await em.result.current.saveConfig({ email: 'novo@recanto.org' })).toBe(true);
      expect(await em.result.current.disconnectGmail()).toBe(true);
    });
    expect(em.result.current.gmailStatus?.connected).toBe(false);

    let matsDb: Material[] = [
      { id: 'm1', title: 'Apostila Luz', category: 'liturgia', type: 'text' },
    ];
    const matEntity = {
      list: async () => matsDb,
      create: async (d: Partial<Material>) => {
        const created = { id: 'm2', title: d.title ?? '', category: d.category } as Material;
        matsDb = [...matsDb, created];
        return created;
      },
      update: async (id: string, d: Partial<Material>) => {
        matsDb = matsDb.map((m) => (m.id === id ? { ...m, ...d } : m));
        return matsDb[0];
      },
      delete: async (id: string) => {
        matsDb = matsDb.filter((m) => m.id !== id);
      },
    };
    const matHook = renderHook(() =>
      useAdminMaterials(matEntity, async () => ({
        success: true,
        url: 'https://cdn.example.com/a.pdf',
      })),
    );
    await waitFor(() => expect(matHook.result.current.isLoading).toBe(false));
    await act(async () => {
      await matHook.result.current.saveMaterial({ title: 'Guia Novo', category: 'oracao' }, null);
      await matHook.result.current.deleteMaterial('m1');
    });
    expect(matHook.result.current.materials).toHaveLength(1);

    const pcFetch = (async () =>
      ({
        ok: true,
        json: async () => ({
          heroMission: {
            title: 'Bem-vindo',
            description: '',
            buttonText: 'Ir',
            buttonLink: '/',
            backgroundImage: '',
          },
        }),
      }) as Response) as typeof fetch;
    const pcHook = renderHook(() => useAdminPageContent(pcFetch));
    await waitFor(() => expect(pcHook.result.current.isLoading).toBe(false));
    expect(pcHook.result.current.content).toBeTruthy();

    let usersDb: FirebaseUser[] = [
      {
        id: 'u1',
        name: 'Maria',
        email: 'maria@test.com',
        role: 'missionario',
        created_at: '',
      },
    ];
    const usrEntity = {
      list: async () => usersDb,
      create: async (d: Omit<FirebaseUser, 'id' | 'created_at'>) => {
        const created = { ...d, id: 'u2', created_at: '' };
        usersDb = [...usersDb, created];
        return created;
      },
      update: async () => ({ ...usersDb[0] }),
      delete: async (id: string) => {
        usersDb = usersDb.filter((u) => u.id !== id);
      },
    };
    const uh = renderHook(() => useAdminUsers(usrEntity));
    await waitFor(() => expect(uh.result.current.isLoading).toBe(false));
    await act(async () => {
      await uh.result.current.saveUser(undefined, { name: 'João', email: 'joao@test.com' });
      await uh.result.current.deleteUser('u1');
    });
    expect(uh.result.current.users).toHaveLength(1);
  });

  it('UserFormDialog e MaterialFormDialog renderizam e submetem dados', async () => {
    const savedUsers: string[] = [];
    render(
      <div>
        <UserFormDialog
          isOpen
          setIsOpen={() => {}}
          user={{
            id: 'u1',
            name: 'Pedro',
            email: 'pedro@test.com',
            role: 'missionario',
            created_at: '',
          }}
          onSave={async (id, data) => {
            savedUsers.push(`${id}:${data.name}`);
            return true;
          }}
        />
        <MaterialFormDialog
          isOpen
          setIsOpen={() => {}}
          material={{
            id: 'm1',
            title: 'Guia de Oração',
            type: 'text',
            category: 'oracao',
          }}
          onFinished={() => {}}
        />
      </div>,
    );

    expect(screen.getByDisplayValue('Pedro')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Guia de Oração')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /Salvar/i })[0]);
    await waitFor(() => expect(savedUsers).toHaveLength(1));
  });

  it('hooks e componentes de community (feed, post, poll, composers, filter) operam via DI', async () => {
    const cats: CommunityCategory[] = [
      { id: 'c1', slug: 'geral', name: 'Geral', order: 0, created_by: 'u1', created_at: '' },
    ];
    const post: CommunityPost = {
      id: 'p1',
      kind: 'forum',
      title: 'Partilha',
      body: 'Deus é amor',
      category_id: 'c1',
      visibility: { scope: 'global' },
      created_by: 'u1',
      created_by_name: 'Ana',
      created_at: '2025-01-01T10:00:00Z',
    };
    const pollPost: CommunityPost = {
      id: 'poll1',
      kind: 'poll',
      title: 'Horário de oração',
      body: ' ',
      visibility: { scope: 'global' },
      poll_options: [
        { id: 'o1', label: '08h' },
        { id: 'o2', label: '20h' },
      ],
      created_by: 'u1',
      created_by_name: 'Ana',
      created_at: '2025-01-01T10:00:00Z',
    };
    const reply: CommunityReply = {
      id: 'r1',
      post_id: 'p1',
      body: 'Amém!',
      created_by: 'u2',
      created_by_name: 'João',
      created_at: '2025-01-01T11:00:00Z',
    };

    expect(
      filterByCategory([post, pollPost], {
        type: 'admin',
        id: 'c1',
        name: 'Geral',
      }),
    ).toHaveLength(1);
    expect(
      filterByCategory([post, pollPost], {
        type: 'virtual',
        virtualKind: 'polls',
        id: 'polls',
        name: 'Enquetes',
      }),
    ).toHaveLength(1);

    const catSvc = { listCategories: async () => cats };
    const ch = renderHook(() => useCategories(catSvc));
    await waitFor(() => expect(ch.result.current.loading).toBe(false));
    expect(ch.result.current.categories).toHaveLength(1);

    const feedScope = { scope: 'global' as const };
    const feedSvc = {
      listAllAggregated: async () => [post, pollPost],
      listByScope: async () => [post],
    };
    const fh = renderHook(() =>
      useCommunityFeed({ scope: feedScope, kind: 'forum', service: feedSvc }),
    );
    await waitFor(() => expect(fh.result.current.loading).toBe(false));
    expect(fh.result.current.posts).toHaveLength(1);

    const postRepoDi = { get: async () => post };
    const postSvcDi = { listReplies: async () => [reply] };
    const postDeps = { postRepo: postRepoDi, service: postSvcDi };
    const ph = renderHook(() => useCommunityPost('p1', postDeps));
    await waitFor(() => expect(ph.result.current.loading).toBe(false));
    expect(ph.result.current.replies).toHaveLength(1);

    const votes: PollVote[] = [
      { id: 'v1', poll_id: 'poll1', user_id: 'u1', option_id: 'o1', voted_at: '' },
    ];
    const voted: string[] = [];
    const pollPostRepo = { get: async () => pollPost };
    const pollVoteRepo = {
      subscribeToPoll: (_id: string, cb: (v: PollVote[]) => void) => {
        cb(votes);
        return () => {};
      },
    };
    const pollSvc = {
      castVote: async (_p: string, _u: string, opt: string) => {
        voted.push(opt);
      },
    };
    const pollDeps = {
      postRepo: pollPostRepo,
      voteRepo: pollVoteRepo,
      service: pollSvc,
    };
    const pl = renderHook(() => usePoll('poll1', 'u1', pollDeps));
    await waitFor(() => expect(pl.result.current.loading).toBe(false));
    expect(pl.result.current.totalVotes).toBe(1);
    await act(async () => {
      await pl.result.current.vote('o2');
    });
    expect(voted).toEqual(['o2']);

    const createdCalls: string[] = [];
    const { unmount } = render(
      <div>
        <CategoryCard
          name="Partilhas"
          description="Vida fraterna"
          count={3}
          icon={<MessageSquare className="w-4 h-4" />}
          automatic
          onClick={() => createdCalls.push('cat')}
        />
        <PostsFeed
          posts={[post]}
          userId="u1"
          canVote
          onOpenPost={(p) => createdCalls.push(`open:${p.id}`)}
        />
        <PostComposer
          kind="forum"
          visibility={{ scope: 'global' }}
          userId="u1"
          userName="Ana"
          lockedCategoryId="c1"
          service={{
            createPost: async () => {
              createdCalls.push('post');
              return post;
            },
            listCategories: async () => cats,
          }}
        />
        <PollComposer
          visibility={{ scope: 'global' }}
          userId="u1"
          userName="Ana"
          lockedCategoryId="c1"
          service={{
            createPost: async () => {
              createdCalls.push('poll');
              return pollPost;
            },
            listCategories: async () => cats,
          }}
        />
        <ReplyComposer
          postId="p1"
          userId="u1"
          userName="Ana"
          service={{
            reply: async () => {
              createdCalls.push('reply');
              return reply;
            },
          }}
        />
      </div>,
    );

    await waitFor(() => expect(screen.getAllByRole('combobox').length).toBeGreaterThanOrEqual(2));
    fireEvent.click(screen.getByText('Partilhas'));
    expect(createdCalls).toContain('cat');
    fireEvent.click(screen.getByText('Partilha'));
    expect(createdCalls).toContain('open:p1');
    unmount();
  });
});
