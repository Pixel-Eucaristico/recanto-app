import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

beforeAll(() => {
  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
      this.open = false;
    };
  }
});
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { VideoPickerModal } from '@/features/formation-admin/components/VideoPicker';
import { ActivityManager } from '@/features/formation-admin/components/ActivityManager';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker';
import { LessonBookExcerpt } from '@/features/lesson/components/LessonBookExcerpt';
import RolesTab from '@/features/admin/components/RolesTab';
import { MainContentView } from '@/app/(app)/app/dashboard/main-content/_MainContentView';
import ForumAskPlugin from '@/features/lesson/activities/forum-ask-plugin/ForumAskPlugin';
import ForumReplyPlugin from '@/features/lesson/activities/forum-reply-plugin/ForumReplyPlugin';
import {
  detectVideoDuration,
  formatDuration,
  parseDurationString,
} from '@/features/lesson/video-player/utils/detectVideoDuration';
import type { PermissionsConfig } from '@/entities/PermissionsConfig';
import type { Book, BookChapter } from '@/domain/library/types';
import type { LessonBookCitation } from '@/domain/formation/types';
import type { CommunityPost, CommunityReply } from '@/domain/community/types';

const makeRouter = (): AppRouterInstance => ({
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: async () => true,
  replace: async () => true,
  prefetch: async () => {},
});

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-r2',
    email: 'admin@recanto.org',
    name: 'Admin R2',
    role: 'admin',
    created_at: '',
  },
  login: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: () => true,
  loading: false,
  dynamicPermissions: { admin: ['*'] },
  permissionsLoaded: true,
  authProviders: [],
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
};

describe('Wave 10B Round 2 Booster — High-Yield DI & Pure Functions', () => {
  it('detectVideoDuration, ForumAskPlugin e ForumReplyPlugin cobrem utilitários e métodos async via DI', async () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(3665)).toBe('1:01:05');
    expect(parseDurationString('1:30:45')).toBe(5445);
    expect(parseDurationString('5:30')).toBe(330);
    expect(parseDurationString('42')).toBe(42);
    expect(parseDurationString('')).toBeNull();
    expect(parseDurationString('xx:yy')).toBeNull();

    const ytDur = await detectVideoDuration('https://youtu.be/dQw4w9WgXcQ', (async () => ({
      ok: true,
      json: async () => ({ durationSeconds: 212 }),
    })) as unknown as typeof fetch);
    expect(ytDur).toBe(212);
    const badDur = await detectVideoDuration('https://youtu.be/dQw4w9WgXcQ', (async () => ({
      ok: false,
    })) as unknown as typeof fetch);
    expect(badDur).toBeNull();
    expect(await detectVideoDuration('')).toBeNull();

    const postMine: CommunityPost = {
      id: 'pm-1',
      kind: 'forum',
      title: 'Minha partilha',
      body: 'Corpo',
      visibility: { scope: 'lesson', track_id: 't1', lesson_id: 'l1' },
      created_by: 'u-r2',
      created_by_name: 'Admin R2',
      created_at: '2026-01-01T00:00:00Z',
    };
    const postOther: CommunityPost = { ...postMine, id: 'po-1', created_by: 'u-other' };
    const replyMine: CommunityReply = {
      id: 'rm-1',
      post_id: 'po-1',
      body: 'Resposta edificante',
      created_by: 'u-r2',
      created_by_name: 'Admin R2',
      created_at: '2026-01-01T01:00:00Z',
    };
    const ctx = { userId: 'u-r2', trackId: 't1', moduleId: 'm1', lessonId: 'l1' };

    expect(
      await (
        ForumAskPlugin as unknown as {
          isCompleted: (
            c: { min_posts: number },
            ctxArg: typeof ctx,
            d: unknown,
          ) => Promise<boolean>;
        }
      ).isCompleted({ min_posts: 1 }, ctx, { findPosts: async () => [postMine, postOther] }),
    ).toBe(true);
    const askHist = await (
      ForumAskPlugin as unknown as {
        getHistory: (c: unknown, ctxArg: typeof ctx, d: unknown) => Promise<unknown[]>;
      }
    ).getHistory({}, ctx, {
      findPosts: async () => [postMine],
      listVersions: async () => [
        {
          id: 'v1',
          created_at: '2026-01-01T02:00:00Z',
          created_by: 'u-r2',
          summary: 'Edição',
          snapshot: {},
        },
      ],
    });
    expect(askHist).toHaveLength(1);

    expect(
      await (
        ForumReplyPlugin as unknown as {
          isCompleted: (
            c: { min_replies: number },
            ctxArg: typeof ctx,
            d: unknown,
          ) => Promise<boolean>;
        }
      ).isCompleted({ min_replies: 1 }, ctx, {
        findPosts: async () => [postOther],
        findReplies: async () => [replyMine],
      }),
    ).toBe(true);
    const replyHist = await (
      ForumReplyPlugin as unknown as {
        getHistory: (c: unknown, ctxArg: typeof ctx, d: unknown) => Promise<unknown[]>;
      }
    ).getHistory({}, ctx, {
      findPosts: async () => [postOther],
      findReplies: async () => [replyMine],
      listVersions: async () => [
        {
          id: 'v2',
          created_at: '2026-01-01T03:00:00Z',
          created_by: 'u-r2',
          summary: 'Edit',
          snapshot: {},
        },
      ],
    });
    expect(replyHist).toHaveLength(1);
  });

  it('VideoPicker e ActivityManager exercitam tabs, upload, loaders e seleção via DI', async () => {
    const picked: string[] = [];
    let isConnected = true;
    const rVp = render(
      <VideoPickerModal
        onPick={(v: { title: string }) => picked.push(v.title)}
        onClose={() => {}}
        fetchFn={
          (async (url: RequestInfo | URL) => {
            const u = String(url);
            if (u.includes('status'))
              return { ok: true, json: async () => ({ connected: isConnected }) } as Response;
            if (u.includes('disconnect')) {
              isConnected = false;
              return { ok: true, json: async () => ({}) } as Response;
            }
            if (u.includes('videos')) {
              return {
                ok: true,
                json: async () => ({
                  videos: [
                    {
                      id: 'yt-1',
                      title: 'Formação 1',
                      url: 'https://youtu.be/yt1',
                      durationSeconds: 95,
                      thumbnailUrl: '',
                    },
                  ],
                }),
              } as Response;
            }
            return { ok: true, json: async () => ({}) } as Response;
          }) as unknown as typeof fetch
        }
      />,
    );
    await waitFor(() => expect(screen.getByText('Formação 1')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('tab', { name: /Enviar novo/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Meus vídeos/i }));
    fireEvent.click(screen.getByText('Formação 1'));
    expect(picked).toEqual(['Formação 1']);
    rVp.unmount();

    const flagChanges: string[] = [];
    const rAm = render(
      <ActivityManager
        lessonId="l1"
        createdBy="u-r2"
        flags={{
          requires_quiz: true,
          requires_flashcards: true,
          requires_case_study: false,
          requires_word_search: false,
          requires_crossword: false,
          requires_mind_map: false,
        }}
        onChange={(f) => flagChanges.push(...Object.keys(f))}
        onOrderChange={() => {}}
        loaders={{
          quiz: async () => ({ questions: [{}, {}] }),
          flashcards: async () => ({ cards: [{}] }),
          case_study: async () => null,
          word_search: async () => null,
          crossword: async () => null,
          mind_map: async () => null,
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Quiz')).toBeInTheDocument());
    fireEvent.click(screen.getAllByRole('button', { name: /Obrigatória/i })[0]);
    expect(flagChanges.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: /Adicionar atividade/i }));
    fireEvent.click(screen.getByRole('button', { name: /Caça-palavras/i }));
    rAm.unmount();
  });

  it('CanonicalRefPicker e LessonBookExcerpt exercitam modais de livro, spoilers e marcas de leitura via DI', async () => {
    const book: Book = {
      id: 'bk-c1',
      title: 'Tratado da Verdadeira Devoção',
      author: 'São Luís de Montfort',
      language: 'pt',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u-r2',
      created_at: '',
    };
    const chap: BookChapter = {
      id: 'ch-c1',
      book_id: 'bk-c1',
      order: 1,
      title: 'Consagração Total',
      kind: 'chapter',
      blocks: [{ id: 'b1', kind: 'paragraph', ref: '1:1', content: 'A Jesus por Maria[^1].' }],
      footnotes: [{ id: 'f1', anchor_block_id: 'b1', number: 1, content: 'TVD n. 62' }],
      created_at: '',
    };

    let citation: LessonBookCitation = { book_id: 'bk-c1', start_ref: '1:1', end_ref: '1:1' };
    const rPicker = render(
      <AuthContext.Provider value={adminAuth}>
        <CanonicalRefPicker
          citation={citation}
          onChange={(c) => {
            citation = c;
          }}
          onRemove={() => {}}
          service={{
            listCatalog: async () => [book],
            listChapters: async () => [chap],
            saveBook: async (b) => ({ ...book, ...b, id: b.id ?? 'bk-new' }),
            saveChapter: async (c) => ({ ...chap, ...c, id: c.id ?? 'ch-new' }),
            deleteChapter: async () => {},
          }}
        />
      </AuthContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('Consagração Total')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(screen.getByPlaceholderText(/Leia atentamente/i), {
      target: { value: 'Meditar hoje' },
    });
    expect(citation.note).toBe('Meditar hoje');
    rPicker.unmount();

    const { container, unmount: uExc } = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <LessonBookExcerpt
            citation={{ book_id: 'bk-c1', start_ref: '1:1', end_ref: '1:1', note: 'Leia com fé' }}
            deps={{
              library: {
                getBook: async () => book,
                listChapters: async () => [chap],
              },
              progressRepo: {
                get: async () => null,
                upsert: async (input) => ({
                  id: 'u-r2_bk-c1',
                  user_id: input.user_id,
                  book_id: input.book_id,
                  last_chapter_order: input.last_chapter_order,
                  last_ref: input.last_ref,
                  percent: input.percent,
                  updated_at: input.updated_at,
                }),
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText(/Leia com fé/i)).toBeInTheDocument());
    const markBtn = screen.queryByRole('button', { name: /Marcar como lido/i });
    if (markBtn) fireEvent.click(markBtn);
    const fnMarker = container.querySelector('[data-fn-id="1"]');
    if (fnMarker) fireEvent.click(fnMarker);
    uExc();
  });

  it('RolesTab e MainContentView exercitam busca/toggles e seções CMS via DI', async () => {
    let rolesDb: PermissionsConfig[] = [
      { id: 'missionario', display_name: 'Missionário', features: ['view:dashboard'] },
    ];
    const rRoles = render(
      <RolesTab
        confirmFn={() => true}
        permissionsService={{
          list: async () => rolesDb,
          update: async (id, patch) => {
            rolesDb = rolesDb.map((r) => (r.id === id ? { ...r, ...patch } : r));
            return rolesDb[0];
          },
          create: async (role) => {
            const c = { id: 'custom', ...role };
            rolesDb = [...rolesDb, c];
            return c;
          },
          delete: async (id) => {
            rolesDb = rolesDb.filter((r) => r.id !== id);
          },
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Missionário')).toBeInTheDocument());
    fireEvent.change(screen.getAllByPlaceholderText('Pesquisar...')[0], {
      target: { value: 'dashboard' },
    });
    fireEvent.change(screen.getAllByPlaceholderText('Ex: Administrador')[0], {
      target: { value: 'Missionário Consagrado' },
    });
    const checkInputs = screen.getAllByRole('checkbox');
    fireEvent.click(checkInputs[checkInputs.length - 1]);
    rRoles.unmount();

    const rMc = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <MainContentView
            deps={{
              fetchFn: (async () => ({
                ok: true,
                json: async () => ({
                  heroMission: {
                    title: 'Recanto',
                    description: 'Amor',
                    buttonText: 'Saiba mais',
                    buttonLink: '/sobre',
                    backgroundImage: '',
                  },
                  about: { title: 'Sobre', description: 'Desc', image: '' },
                  communityFeedbacks: [
                    {
                      id: 1,
                      name: 'Ana',
                      role: 'Membro',
                      avatar: '',
                      comment: 'Ótimo',
                      date: '2026',
                    },
                  ],
                  projects: [
                    {
                      id: 1,
                      title: 'Proj 1',
                      description: 'D1',
                      image: '',
                      category: 'social',
                      link: '',
                    },
                  ],
                  evangelization: [
                    { id: 1, title: 'Ev 1', description: 'D1', icon: 'Heart', audience: 'Jovens' },
                  ],
                }),
              })) as unknown as typeof fetch,
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getByDisplayValue('Recanto')).toBeInTheDocument());
    fireEvent.change(screen.getByDisplayValue('Recanto'), {
      target: { value: 'Recanto Misericordioso' },
    });
    expect(screen.getByDisplayValue('Recanto Misericordioso')).toBeInTheDocument();
    rMc.unmount();
  });

  it('VideoPickerModal renderiza estado desconectado via DI', async () => {
    const rDisc = render(
      <VideoPickerModal
        onPick={() => {}}
        onClose={() => {}}
        fetchFn={
          (async () => ({
            ok: true,
            json: async () => ({ connected: false }),
          })) as unknown as typeof fetch
        }
      />,
    );
    await waitFor(() => expect(screen.getByText('YouTube não conectado.')).toBeInTheDocument());
    rDisc.unmount();
  });
});
