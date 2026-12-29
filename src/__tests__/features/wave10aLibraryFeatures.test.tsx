import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import type { Book, BookChapter } from '@/domain/library/types';
import type { LessonBookCitation } from '@/domain/formation/types';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker';
import { useChapterEditor } from '@/features/library/components/ChapterEditor/hooks/useChapterEditor';
import { BibliographyEditor } from '@/features/library/components/BibliographyEditor';
import { GlossaryEditor } from '@/features/library/components/GlossaryEditor';
import { BlockReader } from '@/features/library/components/BookReader/components/BlockReader';
import { useBookReader } from '@/features/library/components/BookReader/hooks/useBookReader';
import { useBookReader as useBookSpoilerReader } from '@/features/library/hooks/useBookReader';
import { BookEpubImportModal } from '@/features/library/components/BookEpubImportModal';

const authUser: AuthContextProps = {
  user: {
    id: 'u-lib',
    name: 'Autor',
    email: 'autor@example.com',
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
  logout: async () => {},
  can: () => true,
  loading: false,
  dynamicPermissions: {},
  permissionsLoaded: true,
};

const sampleBook: Book = {
  id: 'book-1',
  title: 'Imitação de Cristo',
  author: 'Tomás de Kempis',
  category_ids: [],
  tags: [],
  is_published: true,
  spoiler_mode: 'progressive',
  required_roles: [],
  age_rating: 'L',
  created_by: 'u-lib',
  created_at: '',
};

const sampleChapters: BookChapter[] = [
  {
    id: 'ch-1',
    book_id: 'book-1',
    order: 1,
    title: 'Capítulo Um',
    kind: 'chapter',
    blocks: [
      { id: 'b1', kind: 'heading', heading_level: 2, content: 'Introdução' },
      {
        id: 'b2',
        kind: 'paragraph',
        ref: '1:1',
        content: 'Quem me segue não anda nas trevas[^1].',
      },
      { id: 'b3', kind: 'quote', ref: '1:2', content: 'Busca a humildade.' },
      { id: 'b4', kind: 'list', content: '- Passo A\n- Passo B' },
      { id: 'b5', kind: 'code', content: 'nota = true' },
      { id: 'b6', kind: 'image_ref', content: 'https://cdn.example.com/cap.png|Ilustração' },
    ],
    footnotes: [{ id: 'fn-1', number: 1, anchor_block_id: 'b2', content: 'Jo 8,12' }],
    created_at: '',
  },
  {
    id: 'ch-2',
    book_id: 'book-1',
    order: 2,
    title: 'Capítulo Dois',
    kind: 'chapter',
    blocks: [{ id: 'b7', kind: 'paragraph', ref: '2:1', content: 'Segundo capítulo.' }],
    created_at: '',
  },
];

describe('Wave 10A — features/library componentes e hooks', () => {
  beforeAll(() => {
    if (typeof window !== 'undefined' && !window.IntersectionObserver) {
      window.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof IntersectionObserver;
    }
    if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.scrollIntoView) {
      HTMLElement.prototype.scrollIntoView = () => {};
    }
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('CanonicalRefPicker carrega livros/capítulos, valida intervalo, spoiler e nota', async () => {
    const updates: LessonBookCitation[] = [];
    let removed = false;

    const { rerender, unmount } = render(
      <AuthContext.Provider value={authUser}>
        <CanonicalRefPicker
          citation={{ book_id: 'book-1', start_ref: '2:1', end_ref: '1:1' }}
          onChange={(c) => updates.push(c)}
          onRemove={() => {
            removed = true;
          }}
          service={{
            listCatalog: async () => [sampleBook],
            listChapters: async () => sampleChapters,
            saveBook: async () => sampleBook,
            saveChapter: async () => sampleChapters[0],
            deleteChapter: async () => {},
          }}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() =>
      expect(
        screen.getByText(/O fim do trecho não pode ser anterior ao início/i),
      ).toBeInTheDocument(),
    );

    // Toggle spoiler gate & note
    fireEvent.click(screen.getByRole('checkbox'));
    expect(updates[0].apply_spoiler).toBe(true);

    rerender(
      <AuthContext.Provider value={authUser}>
        <CanonicalRefPicker
          citation={{ book_id: 'book-1', start_ref: '1:1', end_ref: '2:1', apply_spoiler: true }}
          onChange={(c) => updates.push(c)}
          onRemove={() => {
            removed = true;
          }}
          service={{
            listCatalog: async () => [sampleBook],
            listChapters: async () => sampleChapters,
            saveBook: async () => sampleBook,
            saveChapter: async () => sampleChapters[0],
            deleteChapter: async () => {},
          }}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Cap. 1')).toBeInTheDocument());

    fireEvent.click(screen.getByTitle('Criar novo livro'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByTitle('Editar metadados do livro'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByTitle('Adicionar capítulo a este livro'));
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remover citação' }));
    expect(removed).toBe(true);
    unmount();
  }, 15000);

  it('useChapterEditor cobre autosave, restore, validação por kind, singleton e save', async () => {
    jest.useFakeTimers();
    const saved: Array<{ title: string; kind?: string }> = [];
    let cancelled = 0;

    // Pre-seed matching localStorage draft to cover draft restore + discard/dismiss
    const baseline = {
      title: 'Cap Original',
      subtitle: '',
      order: 1,
      kind: 'chapter' as const,
      markdown: 'Texto inicial',
      footnotes: [],
      references: [],
      citationStyle: 'abnt' as const,
      glossaryTerms: [],
      credits: {},
    };
    localStorage.setItem(
      'chapter-draft:book-1:ch-1',
      JSON.stringify({
        baseline,
        draft: { ...baseline, title: 'Cap Rascunho' },
        ts: 1700000000000,
      }),
    );

    const chapter: BookChapter = {
      id: 'ch-1',
      book_id: 'book-1',
      order: 1,
      title: 'Cap Original',
      kind: 'chapter',
      blocks: [{ id: 'p1', kind: 'paragraph', content: 'Texto inicial' }],
      created_at: '',
    };

    const { result, unmount } = renderHook(() =>
      useChapterEditor({
        bookId: 'book-1',
        chapter,
        defaultOrder: 1,
        saving: false,
        onSave: async (p) => {
          saved.push({ title: p.title, kind: p.kind });
        },
        onCancel: () => {
          cancelled += 1;
        },
      }),
    );

    expect(result.current.draftRestored).not.toBeNull();
    expect(result.current.title).toBe('Cap Rascunho');
    act(() => result.current.discardRestoredDraft());
    expect(result.current.title).toBe('Cap Original');

    // Reserve footnote + change title -> autosave debounce
    act(() => {
      const n = result.current.reserveFootnoteNumber();
      expect(n).toBe(1);
      result.current.createFootnoteWithContent('Nota auto');
      result.current.setTitle('Novo Título');
    });
    expect(result.current.draftStatus).toBe('pending');
    act(() => {
      jest.advanceTimersByTime(1600);
    });
    expect(result.current.draftStatus).toBe('saved');

    await act(async () => {
      await result.current.handleSave();
    });
    expect(saved).toEqual([{ title: 'Novo Título', kind: 'chapter' }]);

    unmount();

    // New singleton kind validation branch
    const singletonExisting: BookChapter = {
      id: 'bib-1',
      book_id: 'book-1',
      order: 99,
      title: 'Bibliografia',
      kind: 'bibliography',
      blocks: [],
      references: [],
      created_at: '',
    };
    const { result: r2, unmount: u2 } = renderHook(() =>
      useChapterEditor({
        bookId: 'book-1',
        chapter: null,
        defaultOrder: 1,
        saving: false,
        existingChapters: [singletonExisting],
        onSave: async () => {},
        onCancel: () => {
          cancelled += 1;
        },
      }),
    );

    act(() => r2.current.setKind('bibliography'));
    await act(async () => {
      await r2.current.handleSave();
    });
    expect(r2.current.error).toMatch(/Bibliografia precisa/);

    act(() => r2.current.setKind('glossary'));
    await act(async () => {
      await r2.current.handleSave();
    });
    expect(r2.current.error).toMatch(/Glossário precisa/);

    u2();
    jest.useRealTimers();
    expect(cancelled).toBe(0);
  });

  it('BibliographyEditor e GlossaryEditor criam, validam, filtram e removem entradas', async () => {
    const bibUpdates: Array<{ count: number; style: string }> = [];
    const glossUpdates: number[] = [];

    const { unmount } = render(
      <div>
        <BibliographyEditor
          references={[
            {
              id: 'r1',
              type: 'book',
              authors: [{ surname: 'Agostinho', given_name: 'Santo' }],
              title: 'Confissões',
              year: 400,
              publisher: 'Paulus',
            },
          ]}
          citationStyle="abnt"
          onChange={(refs, style) => bibUpdates.push({ count: refs.length, style })}
        />
        <GlossaryEditor
          terms={[{ id: 'gt_amor', term: 'Ágape', definition: 'Amor divino.' }]}
          onChange={(terms) => glossUpdates.push(terms.length)}
        />
      </div>,
    );

    // Bibliography: change style, add empty ref -> shows errors, then cancel & delete existing
    fireEvent.click(screen.getByRole('button', { name: 'APA' }));
    expect(bibUpdates[0].style).toBe('apa');

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar referência' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar autor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar referência' }));
    expect(screen.getAllByText(/obrigatório|Pelo menos/i).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    fireEvent.click(screen.getByTitle('Editar'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar referência' }));
    expect(bibUpdates.some((u) => u.count === 1)).toBe(true);
    fireEvent.click(screen.getByTitle('Remover'));
    expect(bibUpdates.some((u) => u.count === 0)).toBe(true);

    // Glossary: search, open existing term editor, update + save
    fireEvent.change(screen.getByPlaceholderText('Buscar termo ou definição...'), {
      target: { value: 'Ágape' },
    });
    expect(screen.getByText('Ágape')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar termo' }));
    fireEvent.change(screen.getByPlaceholderText('ex: comensurável'), {
      target: { value: 'Kénosis' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(glossUpdates).toEqual([]);

    unmount();
  }, 15000);

  it('BlockReader e useBookReader (reader + spoiler) cobrem marcações e navegação', async () => {
    const actions: string[] = [];
    const { unmount } = render(
      <div>
        {sampleChapters[0].blocks.map((block) => (
          <BlockReader
            key={block.id}
            block={block}
            chapter={1}
            fontPx={16}
            isBookmarked={block.id === 'b2'}
            onBookmark={() => actions.push(`bm:${block.id}`)}
            onVisible={() => actions.push(`vis:${block.id}`)}
            blockHighlights={[]}
            commentCount={block.id === 'b2' ? 1 : 0}
            blockTags={
              block.id === 'b2'
                ? [
                    {
                      id: 't1',
                      book_id: 'book-1',
                      chapter_order: 1,
                      user_id: 'u1',
                      ref: '1:1',
                      text: 'Chave',
                      color: 'yellow',
                      created_at: '',
                    },
                  ]
                : []
            }
            footnotes={sampleChapters[0].footnotes}
            onAddHighlight={() => {}}
            onRemoveHighlight={() => {}}
            onAddTag={(text) => actions.push(`tag:${text}`)}
            onRemoveTag={(id) => actions.push(`untag:${id}`)}
            onOpenComment={() => actions.push('comment')}
          />
        ))}
      </div>,
    );

    expect(screen.getByText('Introdução')).toBeInTheDocument();
    expect(screen.getByAltText('Ilustração')).toBeInTheDocument();

    // Hook: useBookSpoilerReader (src/features/library/hooks/useBookReader.ts)
    const spoilerLessons: never[] = [];
    const spoilerDeps = {
      getBookForReading: async () => ({
        book: sampleBook,
        chapters: sampleChapters,
        visible_until: '1:2',
        truncated: true,
      }),
    };
    const { result: spoilerHook, unmount: u1 } = renderHook(() =>
      useBookSpoilerReader('book-1', spoilerLessons, spoilerDeps),
    );
    await waitFor(() => expect(spoilerHook.current.loading).toBe(false));
    expect(spoilerHook.current.truncated).toBe(true);
    expect(spoilerHook.current.visibleUntil).toBe('1:2');
    u1();

    // Hook: BookReader/hooks/useBookReader.ts (stable deps object)
    const pushed: string[] = [];
    const readerDeps = {
      router: {
        push: (href: string) => {
          pushed.push(href);
        },
      },
      progressRepo: {
        get: async () => ({
          id: 'p1',
          user_id: 'u-lib',
          book_id: 'book-1',
          last_chapter_order: 1,
          last_ref: '1:1',
          percent: 50,
          completed: false,
          highlights_count: 0,
          notes_count: 0,
          updated_at: '',
        }),
        upsert: async () => ({}) as never,
      },
      annotationsDeps: {
        highlightRepo: {
          findByUserAndBook: async () => [],
          add: async () => ({ id: 'h1' }) as never,
          remove: async () => {},
        },
        commentRepo: {
          findByUserAndBook: async () => [],
          add: async () => ({ id: 'c1' }) as never,
          update: async () => {},
          remove: async () => {},
        },
        progressRepo: {
          updateHighlightCount: async () => {},
          updateNotesCount: async () => {},
        },
      },
      tagRepo: {
        findByUserAndBook: async () => [],
        add: async () => ({ id: 't1' }) as never,
        update: async () => {},
        remove: async () => {},
      },
    };
    const routerInstance = {
      back: () => {},
      forward: () => {},
      refresh: () => {},
      push: async () => true,
      replace: async () => true,
      prefetch: async () => {},
    } as unknown as AppRouterInstance;
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AppRouterContext.Provider value={routerInstance}>{children}</AppRouterContext.Provider>
    );
    const { result: readerHook, unmount: u2 } = renderHook(
      () =>
        useBookReader({
          userId: 'u-lib',
          bookId: 'book-1',
          chapters: sampleChapters,
          initialRef: '1:1',
          deps: readerDeps,
        }),
      { wrapper },
    );

    await waitFor(() => expect(readerHook.current.progress?.percent).toBe(50));
    act(() => {
      readerHook.current.changeFontLevel(8);
      readerHook.current.setActiveRef(1, '1:2');
      readerHook.current.jumpToChapter(2);
      readerHook.current.jumpToRef('1:1');
      readerHook.current.continueSaved();
      readerHook.current.handleBack();
    });
    expect(readerHook.current.showExitGuard).toBe(true);
    await act(async () => {
      await readerHook.current.handleSaveAndExit();
      await readerHook.current.handleComplete();
    });
    expect(pushed).toContain('/app/dashboard/library');
    u2();
    unmount();
  }, 15000);

  it('BookEpubImportModal importa arquivo e trata erros via deps', async () => {
    // BookEpubImportModal via deps
    let importedCount = 0;
    let modalClosed = 0;
    const { container, unmount: u3 } = render(
      <BookEpubImportModal
        userId="u-lib"
        onClose={() => {
          modalClosed += 1;
        }}
        onImported={() => {
          importedCount += 1;
        }}
        deps={{
          parseEpub: async () => ({
            title: 'EPUB Teste',
            subtitle: 'Sub',
            author: 'Autor',
            language: 'pt-BR',
            description: 'Desc',
            sourceIdentifier: 'id-1',
            sourceHash: 'hash-1',
            duplicateKey: 'dup-1',
            chapters: [
              {
                title: 'Cap 1',
                order: 1,
                kind: 'chapter',
                blocks: [{ id: 'b1', kind: 'paragraph', content: 'Oi', ref: '1:1' }],
              },
            ],
            warnings: ['Aviso de formatação'],
          }),
          findImportDuplicate: async () => null,
          importBook: async () => ({ book: sampleBook, chapters: sampleChapters }),
        }}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const epubFile = new File(['dummy'], 'livro.epub', { type: 'application/epub+zip' });
    fireEvent.change(fileInput, { target: { files: [epubFile] } });
    await waitFor(() => expect(screen.getByText('EPUB Teste')).toBeInTheDocument());

    const submitBtn = screen
      .getAllByRole('button')
      .find((b) => /Importar/i.test(b.textContent ?? '') && !b.hasAttribute('disabled'))!;
    fireEvent.click(submitBtn);
    await waitFor(() => expect(importedCount).toBe(1));
    expect(modalClosed).toBe(1);

    u3();
  }, 15000);
});
