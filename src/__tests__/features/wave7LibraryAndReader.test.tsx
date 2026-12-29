import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { BookReader } from '@/features/library/components/BookReader';
import { useBookReader } from '@/features/library/components/BookReader/hooks/useBookReader';
import { BlockReader } from '@/features/library/components/BookReader/components/BlockReader';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker';
import type {
  Book,
  BookChapter,
  BookComment,
  BookHighlight,
  BookReadingProgress,
  BookTag,
} from '@/domain/library/types';
import type { LessonBookCitation } from '@/domain/formation/types';

function makeAuth(): AuthContextProps {
  return {
    user: {
      id: 'u1',
      name: 'Maria',
      email: 'maria@test.com',
      role: 'admin',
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
}

function makeRouter(pushed: string[]): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: (href) => pushed.push(href),
    replace: () => {},
    prefetch: () => {},
  };
}

const sampleBook: Book = {
  id: 'b1',
  title: 'Caminho de Perfeição',
  subtitle: 'Obra Clássica',
  author: 'Santa Teresa',
  category_ids: [],
  tags: [],
  required_roles: [],
  age_rating: 'L',
  is_published: true,
  spoiler_mode: 'open',
  created_by: 'u1',
  created_at: '',
};

const sampleChapters: BookChapter[] = [
  {
    id: 'ch1',
    book_id: 'b1',
    order: 1,
    title: 'Capítulo Primeiro',
    subtitle: 'Sobre a oração',
    kind: 'chapter',
    footnotes: [{ id: 'fn1', number: 1, anchor_block_id: '', content: 'Cf. Mt 6,6' }],
    blocks: [
      { id: 'h1', kind: 'heading', heading_level: 2, content: 'Abertura' },
      {
        id: 'p1',
        kind: 'paragraph',
        content: 'Quem persevera encontra a paz[^1] e o amor[^99].',
        ref: '1:1',
      },
      { id: 'q1', kind: 'quote', content: 'Só Deus basta.', ref: '1:2' },
      { id: 'l1', kind: 'list', content: '- Passo 1\n- Passo 2' },
      { id: 'c1', kind: 'code', content: 'Gloria in excelsis' },
      { id: 'i1', kind: 'image_ref', content: 'https://example.com/img.png|Legenda' },
    ],
    created_at: '',
  },
];

function createReaderDeps() {
  let currentProgress: BookReadingProgress | null = {
    id: 'u1_b1',
    user_id: 'u1',
    book_id: 'b1',
    last_chapter_order: 1,
    last_ref: '1:1',
    percent: 45,
    updated_at: '2025-01-01T00:00:00.000Z',
  };
  let highlights: BookHighlight[] = [
    {
      id: 'hl1',
      user_id: 'u1',
      book_id: 'b1',
      ref: '1:1',
      color: 'yellow',
      selected_text: 'paz',
      occurrence_index: 1,
      created_at: '',
    },
  ];
  let comments: BookComment[] = [
    {
      id: 'cm1',
      user_id: 'u1',
      book_id: 'b1',
      ref: '1:1',
      text: 'Excelente trecho',
      created_at: '2025-01-01T00:00:00.000Z',
    },
  ];
  let tags: BookTag[] = [
    {
      id: 'tg1',
      user_id: 'u1',
      book_id: 'b1',
      chapter_order: 1,
      ref: '1:1',
      text: 'Oração',
      color: 'blue',
      created_at: '2025-01-01T00:00:00.000Z',
    },
  ];

  return {
    progressRepo: {
      get: async () => currentProgress,
      upsert: async (p: Omit<BookReadingProgress, 'id'>) => {
        currentProgress = { id: 'u1_b1', ...p };
        return currentProgress;
      },
    },
    annotationsDeps: {
      highlightRepo: {
        findByUserAndBook: async () => highlights,
        add: async (
          userId: string,
          bookId: string,
          ref: string,
          color: BookHighlight['color'],
          selectedText?: string,
          occurrenceIndex?: number,
        ) => {
          const item: BookHighlight = {
            id: `hl-${highlights.length + 1}`,
            user_id: userId,
            book_id: bookId,
            ref,
            color,
            selected_text: selectedText,
            occurrence_index: occurrenceIndex,
            created_at: '',
          };
          highlights = [...highlights, item];
          return item;
        },
        remove: async (id: string) => {
          highlights = highlights.filter((h) => h.id !== id);
        },
      },
      commentRepo: {
        findByUserAndBook: async () => comments,
        add: async (userId: string, bookId: string, ref: string, text: string) => {
          const item: BookComment = {
            id: `cm-${comments.length + 1}`,
            user_id: userId,
            book_id: bookId,
            ref,
            text,
            created_at: new Date().toISOString(),
          };
          comments = [...comments, item];
          return item;
        },
        update: async () => {},
        remove: async (id: string) => {
          comments = comments.filter((c) => c.id !== id);
        },
      },
      progressRepo: {
        updateHighlightCount: async () => {},
        updateNotesCount: async () => {},
      },
    },
    tagRepo: {
      findByUserAndBook: async () => tags,
      add: async (
        userId: string,
        bookId: string,
        chapterOrder: number,
        text: string,
        color: BookTag['color'],
        ref?: string,
      ) => {
        const t: BookTag = {
          id: `tg-${tags.length + 1}`,
          user_id: userId,
          book_id: bookId,
          chapter_order: chapterOrder,
          text,
          color,
          ref,
          created_at: new Date().toISOString(),
        };
        tags = [...tags, t];
        return t;
      },
      update: async () => {},
      remove: async (id: string) => {
        tags = tags.filter((t) => t.id !== id);
      },
    },
    notificationService: {
      list: async () => [],
      markRead: async () => {},
      markAllRead: async () => {},
    },
  };
}

describe('Wave 7 — BookReader, useBookReader, BlockReader & CanonicalRefPicker', () => {
  it('useBookReader gerencia fonte, salto entre refs, exit guard e conclusão via DI', async () => {
    const pushed: string[] = [];
    const deps = createReaderDeps();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AppRouterContext.Provider value={makeRouter(pushed)}>
        <AuthContext.Provider value={makeAuth()}>{children}</AuthContext.Provider>
      </AppRouterContext.Provider>
    );

    const { result, unmount } = renderHook(
      () =>
        useBookReader({
          userId: 'u1',
          bookId: 'b1',
          chapters: sampleChapters,
          initialRef: '1:1',
          deps,
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.progress?.percent).toBe(45));
    await waitFor(() => expect(result.current.showContinueBanner).toBe(true));

    act(() => {
      result.current.changeFontLevel(10);
      result.current.setActiveRef(1, '1:2');
      result.current.jumpToChapter(1);
      result.current.jumpToHeading(1, 'h1');
      result.current.jumpToRef('1:2');
      result.current.continueSaved();
      result.current.handleBack();
    });

    expect(result.current.fontLevel).toBe(10);
    expect(result.current.currentRef).toBe('1:2');
    expect(result.current.showExitGuard).toBe(true);

    await act(async () => {
      await result.current.handleSaveAndExit();
    });
    expect(pushed).toContain('/app/dashboard/library');

    act(() => result.current.handleExit());
    expect(pushed).toHaveLength(2);

    await act(async () => {
      await result.current.handleComplete();
    });
    expect(result.current.progress?.percent).toBe(100);
    unmount();
  });

  it('BookReader e BlockReader renderizam blocos, notas de rodapé, modais e controles', async () => {
    const pushed: string[] = [];
    const deps = createReaderDeps();
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }

    const { unmount } = render(
      <AppRouterContext.Provider value={makeRouter(pushed)}>
        <AuthContext.Provider value={makeAuth()}>
          <BookReader
            book={sampleBook}
            chapters={sampleChapters}
            visibleUntil={null}
            truncated={false}
            userId="u1"
            deps={deps}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Começar do início/i })).toBeInTheDocument(),
    );

    // Fecha ContinueModal e testa footnote click delegation
    fireEvent.click(screen.getByRole('button', { name: /Começar do início/i }));
    const fnSup = document.querySelector('[data-fn-id="1"]') as HTMLElement;
    expect(fnSup).toBeTruthy();
    fireEvent.click(fnSup);
    await waitFor(() => expect(screen.getByText('Nota de rodapé')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Continuar lendo/i }));

    unmount();

    // Render BlockReader standalone com todos os tipos de bloco
    const calls: string[] = [];
    const origClip = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => {} },
    });
    try {
      const { unmount: unmountBlock } = render(
        <div>
          {sampleChapters[0].blocks.map((block) => (
            <BlockReader
              key={block.id}
              block={block}
              chapter={1}
              fontPx={16}
              isBookmarked={block.ref === '1:1'}
              onBookmark={() => calls.push(`bm:${block.ref}`)}
              onVisible={() => calls.push(`vis:${block.ref}`)}
              blockHighlights={
                block.ref === '1:1'
                  ? [
                      {
                        id: 'hl1',
                        user_id: 'u1',
                        book_id: 'b1',
                        ref: '1:1',
                        color: 'yellow',
                        selected_text: 'paz',
                        occurrence_index: 1,
                        created_at: '',
                      },
                    ]
                  : []
              }
              commentCount={1}
              blockTags={[]}
              footnotes={sampleChapters[0].footnotes}
              onAddHighlight={() => calls.push('hl')}
              onRemoveHighlight={() => {}}
              onAddTag={(text) => calls.push(`tag:${text}`)}
              onRemoveTag={() => {}}
              onOpenComment={() => calls.push('comment')}
            />
          ))}
        </div>,
      );

      expect(screen.getByText('Gloria in excelsis')).toBeInTheDocument();
      expect(screen.getByAltText('Legenda')).toBeInTheDocument();
      expect(screen.getByText(/Passo 1/i)).toBeInTheDocument();
      unmountBlock();
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: origClip,
      });
    }
  });

  it('CanonicalRefPicker lista livros/capítulos, valida intervalo, spoiler gate e cria livro rápido via DI', async () => {
    let books: Book[] = [sampleBook];
    let chapters: BookChapter[] = [...sampleChapters];
    const updates: LessonBookCitation[] = [];

    const fakeService = {
      listCatalog: async () => books,
      listChapters: async (bookId: string) => chapters.filter((c) => c.book_id === bookId),
      saveBook: async (input: Partial<Book> & { title: string; created_by: string }) => {
        const created: Book = {
          ...sampleBook,
          ...input,
          id: input.id ?? 'b-new',
        };
        books = [...books, created];
        return created;
      },
      saveChapter: async (input: {
        book_id: string;
        order: number;
        title: string;
        blocks: BookChapter['blocks'];
      }) => {
        const ch: BookChapter = {
          id: `ch-${chapters.length + 1}`,
          book_id: input.book_id,
          order: input.order,
          title: input.title,
          kind: 'chapter',
          blocks: input.blocks,
          created_at: '',
        };
        chapters = [...chapters, ch];
        return ch;
      },
      deleteChapter: async () => {},
    };

    const { rerender, unmount } = render(
      <AuthContext.Provider value={makeAuth()}>
        <CanonicalRefPicker
          citation={{ book_id: 'b1', start_ref: '1:2', end_ref: '1:1' }}
          service={fakeService as never}
          onChange={(c) => updates.push(c)}
          onRemove={() => updates.push({ book_id: '__removed__' })}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getAllByText(/Cap\. 1/i).length).toBeGreaterThanOrEqual(1));
    expect(screen.getByText(/não pode ser anterior ao início/i)).toBeInTheDocument();

    // Spoiler checkbox + nota
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(updates.some((u) => u.apply_spoiler === true)).toBe(true);

    // QuickBookCreateModal
    fireEvent.click(screen.getByTitle('Criar novo livro'));
    fireEvent.change(screen.getByPlaceholderText('Ex: Filoteia'), {
      target: { value: 'Castelo Interior' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Criar e adicionar capítulos/i }));
    await waitFor(() =>
      expect(screen.getByText(/Capítulos de "Castelo Interior"/i)).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: /Concluir e usar livro/i }));
    await waitFor(() => expect(updates.some((u) => u.book_id === 'b-new')).toBe(true));

    rerender(
      <AuthContext.Provider value={makeAuth()}>
        <CanonicalRefPicker
          citation={{ book_id: 'b1', start_ref: '1:1', end_ref: '1:2', apply_spoiler: true }}
          service={fakeService as never}
          onChange={(c) => updates.push(c)}
        />
      </AuthContext.Provider>,
    );
    expect(screen.getByText(/Liberar até/i)).toBeInTheDocument();
    unmount();
  });
});
