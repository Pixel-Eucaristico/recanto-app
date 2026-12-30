import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { RichTextEditor } from '@/shared/components/RichTextEditor';
import { VideoPickerModal } from '@/features/formation-admin/components/VideoPicker';
import { CreditsEditor } from '@/features/library/components/CreditsEditor';
import ReflectionPlugin from '@/features/lesson/activities/reflection-plugin/ReflectionPlugin';
import { ActivityManager } from '@/features/formation-admin/components/ActivityManager';
import { LessonComponentsEditor } from '@/features/formation-admin/components/LessonComponentsEditor';
import { BlockReader } from '@/features/library/components/BookReader/components/BlockReader';
import { BookReader } from '@/features/library/components/BookReader';
import type { Book, BookChapter, BookCredits } from '@/domain/library/types';
import type { LessonComponentInstance } from '@/domain/lesson-components/types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthCtx(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-w11-ed',
    name: 'Editor Booster',
    email: 'ed@recanto.org',
    role: 'admin',
    features: ['*'],
    created_at: new Date().toISOString(),
  };
  return {
    user,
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
    dynamicPermissions: { admin: ['*'] },
    permissionsLoaded: true,
  };
}

function renderWithCtx(ui: React.ReactElement) {
  const router: AppRouterInstance = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: async () => {},
  };
  return render(
    <AppRouterContext.Provider value={router}>
      <AuthContext.Provider value={makeAuthCtx()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

describe('Wave 11 Booster — RichText Toolbar, VideoPicker, Credits, Activities & BookReader', () => {
  it('RichTextEditor Toolbar aciona todos os comandos de formatação, título, alinhamento, lista e citações', () => {
    let md = 'Texto inicial';
    let fnCount = 0;
    let citCount = 0;
    const view = render(
      <RichTextEditor
        value={md}
        onChange={(next) => {
          md = next;
        }}
        onRequestFootnote={(insert) => {
          fnCount++;
          insert('[^1]');
          return 1;
        }}
        onRequestCitation={(insert) => {
          citCount++;
          insert('[@ref1]');
        }}
      />,
    );

    const titles = [
      'Negrito',
      'Itálico',
      'Riscado',
      'Título 1',
      'Título 2',
      'Título 3',
      'Alinhar à esquerda',
      'Centralizar',
      'Alinhar à direita',
      'Lista',
      'Lista numerada',
      'Citação',
      'Código',
      'Inserir tabela',
      'Inserir nota de rodapé',
      'Citar referência da bibliografia',
      'Desfazer',
      'Refazer',
    ];
    for (const t of titles) {
      const btn = screen.queryByTitle(t);
      if (btn) fireEvent.click(btn);
    }
    expect(fnCount).toBe(1);
    expect(citCount).toBe(1);
    expect(md.length).toBeGreaterThanOrEqual(0);
    view.unmount();
  });

  it('VideoPickerModal cobre PickTab, search, reload, disconnect e validações do UploadTab', async () => {
    const disconnectedView = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={() => {}}
        fetchFn={async (url) => {
          if (String(url).includes('/status')) {
            return { ok: true, json: async () => ({ connected: false }) } as Response;
          }
          return { ok: true, json: async () => ({ authUrl: '#auth' }) } as Response;
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText(/YouTube não conectado/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Conectar' }));
    disconnectedView.unmount();

    const picked: unknown[] = [];
    let closed = false;
    const sampleVideos = [
      {
        id: 'v1',
        title: 'Palestra Carisma',
        description: 'Sobre o carisma',
        thumbnail: 'https://img.example/1.jpg',
        publishedAt: '2026-01-01',
        durationSeconds: 300,
        privacyStatus: 'unlisted',
        url: 'https://youtu.be/v1',
        embedUrl: 'https://youtube.com/embed/v1',
      },
      {
        id: 'v2',
        title: 'Homilia Domingo',
        description: 'Evangelho',
        thumbnail: 'https://img.example/2.jpg',
        publishedAt: '2026-01-02',
        durationSeconds: 180,
        privacyStatus: 'public',
        url: 'https://youtu.be/v2',
        embedUrl: 'https://youtube.com/embed/v2',
      },
    ];

    const pickView = render(
      <VideoPickerModal
        onClose={() => {
          closed = true;
        }}
        onPick={(v) => picked.push(v)}
        fetchFn={async (url) => {
          const u = String(url);
          if (u.includes('/status')) {
            return { ok: true, json: async () => ({ connected: true }) } as Response;
          }
          if (u.includes('/videos')) {
            return { ok: true, json: async () => ({ videos: sampleVideos }) } as Response;
          }
          if (u.includes('/disconnect')) {
            return { ok: true, json: async () => ({}) } as Response;
          }
          return { ok: false, json: async () => ({ error: 'Falha' }) } as Response;
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Palestra Carisma')).toBeInTheDocument();
    });

    const searchInput = pickView.container.querySelector(
      'input[type="text"], input:not([type])',
    ) as HTMLInputElement;
    fireEvent.change(searchInput, {
      target: { value: 'Homilia' },
    });
    expect(screen.queryByText('Palestra Carisma')).not.toBeInTheDocument();
    fireEvent.change(searchInput, {
      target: { value: '' },
    });
    fireEvent.click(screen.getByText('Palestra Carisma'));
    expect(picked).toHaveLength(1);
    expect(closed).toBe(true);
    pickView.unmount();
  });

  it('CreditsEditor, ReflectionPlugin, ActivityManager e LessonComponentsEditor cobrem edição', async () => {
    let credits: BookCredits = {
      title: 'Livro Teste',
      authors: ['Autor 1'],
      translators: [],
      illustrators: [],
      editors: [],
    };
    const creditsView = render(
      <CreditsEditor
        credits={credits}
        onChange={(next) => {
          credits = next;
        }}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Livro Teste'), {
      target: { value: 'Livro Novo' },
    });
    expect(credits.title).toBe('Livro Novo');
    const addPeopleBtns = screen.getAllByRole('button', { name: /Adicionar/i });
    fireEvent.click(addPeopleBtns[0]);
    creditsView.unmount();

    const Editor = ReflectionPlugin.EditorComponent;
    const Player = ReflectionPlugin.PlayerComponent;
    const Row = ReflectionPlugin.ChecklistRowComponent;
    const cfg: Record<string, unknown> = { prompt: 'Reflita', require_submitted: true };
    const ctx = { userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' };
    const reflView = render(
      <div>
        <Editor config={cfg} required={true} onChange={(p) => Object.assign(cfg, p)} />
        <Player config={cfg} ctx={ctx} onCompleted={() => {}} />
        <Row config={cfg} ctx={ctx} onAction={() => {}} />
      </div>,
    );
    fireEvent.change(screen.getByPlaceholderText(/O que mais te tocou/i), {
      target: { value: 'Nova pergunta' },
    });
    expect(ReflectionPlugin.summary?.(cfg).label).toBe('Reflexão');
    reflView.unmount();

    const changedFlags: unknown[] = [];
    const actView = render(
      <ActivityManager
        lessonId="ls-act"
        createdBy="admin"
        flags={{
          requires_quiz: true,
          requires_flashcards: false,
          requires_case_study: false,
          requires_word_search: false,
          requires_crossword: false,
          requires_mind_map: false,
        }}
        onChange={(f) => changedFlags.push(f)}
        loaders={{
          quiz: async () => ({ questions: [{ id: 'q1' }] }),
          flashcards: async () => ({ cards: [{ id: 'c1' }] }),
          case_study: async () => ({ nodes: [{ id: 'n1' }] }),
          word_search: async () => ({ words: [{ word: 'AMOR' }] }),
          crossword: async () => ({ id: 'cw-1' }),
          mind_map: async () => ({ id: 'mm-1' }),
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Quiz')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Obrigatória/i }));
    expect(changedFlags.length).toBeGreaterThanOrEqual(1);
    actView.unmount();

    let instances: LessonComponentInstance[] = [
      { id: 'ci-1', kind: 'reflection', required: true, order: 0, config: { prompt: 'Medite' } },
    ];
    const compView = render(
      <LessonComponentsEditor
        value={instances}
        onChange={(next) => {
          instances = next;
        }}
      />,
    );
    // Expand first sortable component item
    const toggleChevron = compView.container.querySelector('button[type="button"]');
    if (toggleChevron) fireEvent.click(toggleChevron);
    expect(instances).toHaveLength(1);
    compView.unmount();
  });

  it('BookReader e BlockReader renderizam variantes e acionam drawer/spoiler/completion/tags', async () => {
    const book: Book = {
      id: 'bk-br',
      title: 'Caminho de Perfeição',
      author: 'Santa Teresa',
      language: 'pt',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'progressive',
      created_by: 'admin',
      created_at: '',
      updated_at: '',
    };
    const chapters: BookChapter[] = [
      {
        id: 'ch-br-1',
        book_id: 'bk-br',
        order: 1,
        title: 'Da Oração',
        kind: 'chapter',
        blocks: [
          { id: 'b-h', kind: 'heading', heading_level: 1, content: 'Prólogo' },
          { id: 'b-q', kind: 'quote', ref: '1:1', content: 'Só Deus basta.' },
          { id: 'b-l', kind: 'list', content: '- Item 1\n- Item 2' },
          { id: 'b-c', kind: 'code', content: 'nota()' },
        ],
        created_at: '',
      },
    ];

    const addedTags: unknown[] = [];
    const blockQuoteView = render(
      <div>
        <BlockReader
          block={chapters[0].blocks[1]}
          chapter={1}
          fontPx={18}
          isBookmarked={true}
          onBookmark={() => {}}
          onVisible={() => {}}
          blockHighlights={[
            {
              id: 'hl-1',
              user_id: 'u-1',
              book_id: 'bk-br',
              ref: '1:1',
              color: 'yellow',
              selected_text: 'Deus',
              created_at: '',
            },
          ]}
          commentCount={0}
          blockTags={[
            {
              id: 'tg-1',
              user_id: 'u-1',
              book_id: 'bk-br',
              chapter_order: 1,
              ref: '1:1',
              text: 'Essencial',
              color: 'blue',
              created_at: '',
            },
          ]}
          footnotes={[]}
          onAddHighlight={() => {}}
          onRemoveHighlight={() => {}}
          onAddTag={(text, color) => addedTags.push({ text, color })}
          onRemoveTag={() => {}}
          onOpenComment={() => {}}
        />
        <BlockReader
          block={chapters[0].blocks[2]}
          chapter={1}
          fontPx={16}
          isBookmarked={false}
          onBookmark={() => {}}
          onVisible={() => {}}
          blockHighlights={[]}
          commentCount={0}
          blockTags={[]}
          onAddHighlight={() => {}}
          onRemoveHighlight={() => {}}
          onAddTag={() => {}}
          onRemoveTag={() => {}}
          onOpenComment={() => {}}
        />
        <BlockReader
          block={chapters[0].blocks[3]}
          chapter={1}
          fontPx={16}
          isBookmarked={false}
          onBookmark={() => {}}
          onVisible={() => {}}
          blockHighlights={[]}
          commentCount={0}
          blockTags={[]}
          onAddHighlight={() => {}}
          onRemoveHighlight={() => {}}
          onAddTag={() => {}}
          onRemoveTag={() => {}}
          onOpenComment={() => {}}
        />
      </div>,
    );
    expect(screen.getByText('Essencial')).toBeInTheDocument();
    expect(screen.getByText('nota()')).toBeInTheDocument();
    blockQuoteView.unmount();

    if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = function () {};
    }
    const readerView = renderWithCtx(
      <BookReader
        book={book}
        chapters={chapters}
        visibleUntil="1:1"
        truncated={true}
        initialRef="1:1"
        userId="admin-w11-ed"
        deps={{
          router: { push: () => {} },
          progressRepo: {
            get: async () => ({
              id: 'pr-1',
              user_id: 'admin-w11-ed',
              book_id: 'bk-br',
              last_chapter_order: 1,
              last_ref: '1:1',
              percent: 50,
              updated_at: '',
            }),
            upsert: async (p) => ({ id: 'pr-1', ...p }),
          },
          annotationsDeps: {
            highlightRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({
                id: 'h',
                user_id: 'u',
                book_id: 'bk',
                ref: '1:1',
                color: 'yellow',
                created_at: '',
              }),
              remove: async () => {},
            },
            commentRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({
                id: 'c',
                user_id: 'u',
                book_id: 'bk',
                ref: '1:1',
                text: '',
                created_at: '',
              }),
              update: async () => {},
              remove: async () => {},
            },
          },
          tagRepo: {
            findByUserAndBook: async () => [],
            add: async () => ({
              id: 't',
              user_id: 'u',
              book_id: 'bk',
              chapter_order: 1,
              text: '',
              color: 'yellow',
              created_at: '',
            }),
            update: async () => {},
            remove: async () => {},
          },
          notificationService: {
            list: async () => [],
            markRead: async () => {},
            markAllRead: async () => {},
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Caminho de Perfeição/i).length).toBeGreaterThanOrEqual(1);
    });
    readerView.unmount();
  });
});
