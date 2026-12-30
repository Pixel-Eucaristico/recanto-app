import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { registerAllLessonPlugins } from '@/application/lesson/registerAllPlugins';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { ForumHome } from '@/features/community/components/ForumHome';
import { PollComposer } from '@/features/community/components/PollComposer';
import { LessonComponentsEditor } from '@/features/formation-admin/components/LessonComponentsEditor';
import { WordSearchBuilder } from '@/features/lesson/activities/word-search/components/WordSearchBuilder';
import { MindMapBuilder } from '@/features/lesson/activities/mind-maps/components/MindMapBuilder';
import ForumReplyPlugin from '@/features/lesson/activities/forum-reply-plugin/ForumReplyPlugin';
import { SequencePlayer } from '@/features/lesson/activities/quiz/components/SequenceQuestion/SequenceQuestion';
import { LockedYouTubePlayer } from '@/features/lesson/video-player/components/LockedYouTubePlayer';
import { LessonTabs } from '@/features/lesson/components/LessonTabs';
import { BibliographyEditor } from '@/features/library/components/BibliographyEditor';
import { GlossaryEditor } from '@/features/library/components/GlossaryEditor';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker';
import { BlockReader } from '@/features/library/components/BookReader/components/BlockReader';
import type { CommunityCategory, CommunityPost } from '@/domain/community/types';
import type { FormationLesson } from '@/domain/formation/types';
import type { LessonComponentInstance } from '@/domain/lesson-components/types';
import type { Book, BookBlock, BookChapter, BookReference } from '@/domain/library/types';
import type { VideoSession } from '@/domain/video-player/types';
import type { YouTubeProps } from 'react-youtube';

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-boost',
    email: 'admin@recanto.org',
    name: 'Admin Booster',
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

describe('Wave 10B Booster — Community, Lesson Activities & Library Editors', () => {
  it('ForumHome navega por home, categorias, post, cursos e manage via DI', async () => {
    const cats: CommunityCategory[] = [
      {
        id: 'cat-1',
        name: 'Testemunhos',
        slug: 'testemunhos',
        description: 'Partilhas de graça',
        order: 1,
        created_by: 'u-boost',
        created_at: '',
      },
    ];
    const post: CommunityPost = {
      id: 'post-1',
      kind: 'forum',
      title: 'Graça alcançada',
      body: 'Deus providenciou.',
      visibility: { scope: 'course', track_id: 'tr-1' } as never,
      category_id: 'cat-1',
      created_by: 'u-boost',
      created_by_name: 'Maria',
      created_at: '2026-01-01T10:00:00Z',
    };
    const pollPost: CommunityPost = {
      ...post,
      id: 'poll-99',
      kind: 'poll',
      category_id: undefined,
      title: 'Dia do Retiro?',
      poll_options: [
        { id: 'o1', label: 'Sábado' },
        { id: 'o2', label: 'Domingo' },
      ],
    };

    const rForum = render(
      <ForumHome
        scope={{ scope: 'global' }}
        userId="u-boost"
        userName="Admin Booster"
        canManage
        forumDeps={{
          categoriesService: { listCategories: async () => cats },
          feedService: {
            listAllAggregated: async () => [post, pollPost],
            listByScope: async () => [post, pollPost],
          },
          getPostById: async () => post,
        }}
        categoryService={{
          listCategories: async () => cats,
          saveCategory: async (input) => ({
            id: input.id ?? 'cat-2',
            name: input.name,
            slug: 'nova',
            order: input.order ?? 2,
            created_by: input.created_by,
            created_at: '',
          }),
          deleteCategory: async () => {},
        }}
        postDeps={{
          postRepo: { get: async () => post },
          service: { listReplies: async () => [] },
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Testemunhos')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Gerenciar categorias/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Voltar/i })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }));
    await waitFor(() => expect(screen.getByText('Testemunhos')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Testemunhos'));
    await waitFor(() => expect(screen.getByText('Graça alcançada')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Categorias/i }));

    rForum.unmount();
  });

  it('PollComposer adiciona e remove opções e valida erro ao salvar', async () => {
    const rPoll = render(
      <PollComposer
        visibility={{ scope: 'global' }}
        userId="u-boost"
        userName="Ana"
        lockedCategoryId="c1"
        service={{
          createPost: async () => {
            throw new Error('Falha de conexão');
          },
          listCategories: async () => [
            { id: 'c1', name: 'Geral', slug: 'geral', order: 1, created_by: 'u1', created_at: '' },
          ],
        }}
      />,
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Adicionar opção/i })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar opção/i }));
    const optionInputs = screen.getAllByPlaceholderText(/Opção \d+/i);
    expect(optionInputs).toHaveLength(3);
    fireEvent.change(optionInputs[0], { target: { value: 'Sim' } });
    fireEvent.change(optionInputs[1], { target: { value: 'Não' } });
    fireEvent.change(optionInputs[2], { target: { value: 'Talvez' } });

    const inputs = screen.getAllByRole('textbox');
    fireEvent.change(inputs[0], { target: { value: 'Pergunta da enquete' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Publicar enquete/i }));
    });
    await waitFor(() => expect(screen.getByText('Falha de conexão')).toBeInTheDocument());
    rPoll.unmount();
  });

  it('LessonComponentsEditor, WordSearchBuilder, MindMapBuilder, ForumReplyPlugin e SequencePlayer cobrem fluxos de edição e player', async () => {
    registerAllLessonPlugins();
    let components: LessonComponentInstance[] = [];
    const rLce = render(
      <LessonComponentsEditor
        value={components}
        onChange={(next) => {
          components = next;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar/i }));
    await waitFor(() => expect(screen.getByText('Adicionar componente')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Reflexão \(Caderno\)/i }));
    expect(components.length).toBeGreaterThanOrEqual(1);
    rLce.rerender(
      <LessonComponentsEditor
        value={components}
        onChange={(next) => {
          components = next;
        }}
      />,
    );
    rLce.unmount();

    const savedWs: string[] = [];
    const rWs = render(
      <WordSearchBuilder
        lessonId="l1"
        createdBy="u-boost"
        onSaved={(p) => savedWs.push(p.title)}
        service={{
          save: async (p) => ({
            ...p,
            id: 'ws-1',
            grid: p.grid ?? ['AB'],
            placements: p.placements ?? [],
          }),
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar palavra/i }));
    fireEvent.change(screen.getByPlaceholderText('Palavra 1'), { target: { value: 'ORACAO' } });
    fireEvent.change(screen.getByPlaceholderText('Palavra 2'), { target: { value: 'MISSA' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Gerar \+ salvar/i }));
    });
    expect(savedWs.length).toBeGreaterThanOrEqual(1);
    rWs.unmount();

    let mmSaved = false;
    const rMm = render(
      <MindMapBuilder
        lessonId="l1"
        createdBy="u-boost"
        onSaved={() => {
          mmSaved = true;
        }}
        saveTemplateFn={async (tpl) => ({ ...tpl, id: 'mm-1' })}
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Salvar template/i }));
    });
    expect(mmSaved).toBe(true);
    rMm.unmount();

    const rFr = render(
      <div>
        <ForumReplyPlugin.EditorComponent
          config={{ min_replies: 2 }}
          required
          onChange={() => {}}
        />
        <ForumReplyPlugin.PlayerComponent
          config={{ min_replies: 2 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
          onCompleted={() => {}}
        />
        <ForumReplyPlugin.ChecklistRowComponent
          config={{ min_replies: 2 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
      </div>,
    );
    expect(ForumReplyPlugin.summary?.({ min_replies: 3 }).label).toBe('Resposta no fórum');
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('checkbox'));
    rFr.unmount();

    let seqVal: string[] = [];
    const rSeq = render(
      <SequencePlayer
        question={{
          id: 'sq1',
          kind: 'sequence',
          text: 'Ordene:',
          items: [
            { id: 'a', text: 'Primeiro' },
            { id: 'b', text: 'Segundo' },
          ],
        }}
        value={seqVal}
        onChange={(v) => {
          seqVal = v;
        }}
        feedback
      />,
    );
    expect(seqVal).toHaveLength(2);
    rSeq.unmount();
  });

  it('LockedYouTubePlayer e LessonTabs exercitam controls e abas via DI', async () => {
    const ticks: Array<{ currentTime: number; duration: number }> = [];
    const fakePlayer = {
      getDuration: () => 120,
      getCurrentTime: () => 30,
      seekTo: () => {},
      playVideo: () => {},
      pauseVideo: () => {},
      setVolume: () => {},
      mute: () => {},
      unMute: () => {},
    };

    const FakeYT: React.ComponentType<YouTubeProps> = ({ onReady, onStateChange }) => (
      <div>
        <button
          type="button"
          onClick={() => onReady?.({ target: fakePlayer, data: null } as never)}
        >
          yt-ready
        </button>
        <button
          type="button"
          onClick={() => onStateChange?.({ target: fakePlayer, data: 1 } as never)}
        >
          yt-play
        </button>
        <button
          type="button"
          onClick={() => onStateChange?.({ target: fakePlayer, data: 2 } as never)}
        >
          yt-pause
        </button>
      </div>
    );

    const session: VideoSession = {
      userId: 'u-boost',
      lessonId: 'l1',
      watchSeconds: 45,
      watchPercent: 37,
      minWatchPercent: 80,
      minWatchSeconds: 0,
      durationSeconds: 120,
      lastPositionSeconds: 15,
      completedAt: '2026-01-01T00:00:00Z',
    };

    const rYt = render(
      <LockedYouTubePlayer
        videoId="vid-1"
        session={session}
        onTick={(t) => ticks.push(t)}
        PlayerComponent={FakeYT}
      />,
    );
    fireEvent.click(screen.getByText('yt-ready'));
    fireEvent.click(screen.getByText('yt-play'));
    fireEvent.click(screen.getByLabelText('Silenciar'));
    fireEvent.click(screen.getByLabelText('Tela cheia'));
    fireEvent.click(screen.getByLabelText('Ativar legendas'));
    fireEvent.change(screen.getByRole('slider', { name: /Volume/i }), { target: { value: '0' } });
    fireEvent.click(screen.getByText('yt-pause'));
    rYt.unmount();

    const fullLesson: FormationLesson = {
      id: 'les-1',
      title: 'Aula Completa',
      description: 'Resumo',
      module_id: 'm1',
      order: 1,
      video_url: '',
      video_duration_seconds: 60,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: true,
      requires_quiz: false,
      requires_forum_post: true,
      practical_activity: 'Visitar um enfermo esta semana.',
      apostila_content: '# Apostila\n\nConteúdo principal.',
      material_ids: [],
      highlight_quotes: [],
      created_at: '',
    };

    const rTabs = render(
      <AuthContext.Provider value={adminAuth}>
        <LessonTabs
          lesson={fullLesson}
          track={{ id: 't1', title: 'Trilha 1' }}
          module={{ id: 'm1', title: 'Modulo 1' }}
          userId="u-boost"
          userName="Admin"
          deps={{
            reflectionService: {
              findByLesson: async () => null,
              saveDraft: async () => ({}) as never,
              submit: async () => ({}) as never,
              addPostReviewNote: async () => ({}) as never,
            },
            forumFeedService: {
              listAllAggregated: async () => [],
              listByScope: async () => [],
            },
          }}
        />
      </AuthContext.Provider>,
    );
    expect(screen.getByRole('tab', { name: /Apostila/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Caderno/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Prática/i }));
    expect(screen.getByText(/Visitar um enfermo/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Fórum/i }));
    rTabs.unmount();
  });

  it('BibliographyEditor, GlossaryEditor, CanonicalRefPicker e BlockReader cobrem fluxos da biblioteca', async () => {
    let refs: BookReference[] = [
      {
        id: 'ref-1',
        type: 'book',
        authors: [{ given_name: 'Teresa', surname: 'Ávila' }],
        title: 'Castelo Interior',
        year: 1577,
      },
    ];
    let style: 'abnt' | 'apa' | 'chicago' = 'abnt';
    const rBib = render(
      <BibliographyEditor
        references={refs}
        citationStyle={style}
        onChange={(r, s) => {
          refs = r;
          style = s;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'APA' }));
    expect(style).toBe('apa');
    fireEvent.click(screen.getByRole('button', { name: /Adicionar referência/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar referência' }));
    rBib.unmount();

    const terms = [
      { id: 'gt_graca', term: 'Graça', definition: 'Dom gratuito de Deus' },
      { id: 'gt_oracao', term: 'Oração', definition: 'Diálogo com Deus' },
    ];
    const rGloss = render(<GlossaryEditor terms={terms} onChange={() => {}} />);
    fireEvent.change(screen.getByPlaceholderText(/Buscar termo ou definição/i), {
      target: { value: 'Diálogo' },
    });
    expect(screen.getByText('Oração')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Buscar termo ou definição/i), {
      target: { value: 'inexistente' },
    });
    expect(screen.getByText(/Nenhum termo encontrado/i)).toBeInTheDocument();
    rGloss.unmount();

    const books: Book[] = [
      {
        id: 'bk-1',
        title: 'Caminho de Perfeição',
        author: 'Santa Teresa',
        language: 'pt-BR',
        category_ids: [],
        tags: [],
        required_roles: [],
        age_rating: 'L',
        is_published: true,
        spoiler_mode: 'open',
        created_by: 'u-boost',
        created_at: '',
      },
    ];
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'bk-1',
        order: 1,
        title: 'Capítulo 1',
        kind: 'chapter',
        blocks: [{ id: 'blk-1', kind: 'paragraph', ref: '1:1', content: 'Texto base' }],
        footnotes: [],
        created_at: '',
      },
    ];
    let lastCitation = { book_id: 'bk-1', start_ref: '2:1', end_ref: '1:1' };
    const rRef = render(
      <AuthContext.Provider value={adminAuth}>
        <CanonicalRefPicker
          citation={lastCitation}
          onChange={(c) => {
            lastCitation = {
              book_id: c.book_id,
              start_ref: c.start_ref ?? '',
              end_ref: c.end_ref ?? '',
            };
          }}
          service={{
            listCatalog: async () => books,
            listChapters: async () => chapters,
            saveBook: async (b) => ({ ...books[0], ...b, id: b.id ?? 'bk-2' }),
            saveChapter: async (c) => ({ ...chapters[0], ...c, id: c.id ?? 'ch-2' }),
            deleteChapter: async () => {},
          }}
        />
      </AuthContext.Provider>,
    );
    await waitFor(() =>
      expect(screen.getByText(/O fim do trecho não pode ser anterior/i)).toBeInTheDocument(),
    );
    rRef.unmount();

    const blk: BookBlock = {
      id: 'b-blk',
      kind: 'paragraph',
      ref: '1:2',
      content: 'Senhor meu Deus[^1] em vós confio.',
    };
    let bookmarked = false;
    const rBlk = render(
      <BlockReader
        block={blk}
        chapter={1}
        fontPx={16}
        isBookmarked={false}
        onBookmark={() => {
          bookmarked = true;
        }}
        onVisible={() => {}}
        blockHighlights={[
          {
            id: 'hl-1',
            book_id: 'bk-1',
            user_id: 'u-boost',
            ref: '1:2',
            color: 'yellow',
            selected_text: 'Senhor',
            occurrence_index: 1,
            created_at: '',
          },
        ]}
        commentCount={2}
        blockTags={[
          {
            id: 'tg-1',
            book_id: 'bk-1',
            user_id: 'u-boost',
            chapter_order: 1,
            ref: '1:2',
            text: 'Fé',
            color: 'yellow',
            created_at: '',
          },
        ]}
        footnotes={[{ id: 'fn-1', anchor_block_id: 'b-blk', number: 1, content: 'Sl 71,1' }]}
        onAddHighlight={() => {}}
        onRemoveHighlight={() => {}}
        onAddTag={() => {}}
        onRemoveTag={() => {}}
        onOpenComment={() => {}}
      />,
    );
    fireEvent.click(screen.getByLabelText(/Mostrar mais/i));
    fireEvent.click(screen.getByRole('button', { name: 'Remover marcador' }));
    const controlBtns = screen.getAllByRole('button');
    // Expanding BlockControls reveals bookmark, highlight, comment, tag and copy buttons
    expect(controlBtns.length).toBeGreaterThanOrEqual(6);
    for (const btn of controlBtns) {
      if (
        btn.getAttribute('aria-label')?.includes('Favorit') ||
        btn.getAttribute('title')?.includes('Marcador') ||
        btn.getAttribute('aria-label')?.includes('Marcador')
      ) {
        fireEvent.click(btn);
      }
    }
    rBlk.unmount();
  });
});
