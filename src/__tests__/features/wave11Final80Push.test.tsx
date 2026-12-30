import React from 'react';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndContext } from '@dnd-kit/core';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { BaseRepository } from '@/shared/firebase/BaseRepository';
import { CitationPickerModal } from '@/features/library/components/CitationPickerModal';
import { FootnotePickerModal } from '@/features/library/components/FootnotePickerModal';
import { BookCatalogGrid } from '@/features/library/components/BookCatalogGrid';
import { SequencePlayer } from '@/features/lesson/activities/quiz/components/SequenceQuestion/SequenceQuestion';
import { TrackTypeManager } from '@/features/formation-admin/components/TrackTypeManager';
import { CategoryManager } from '@/features/community/components/CategoryManager';
import { WordSearchBuilder } from '@/features/lesson/activities/word-search/components/WordSearchBuilder';
import { LockedVideoPlayer } from '@/features/lesson/video-player/components/LockedVideoPlayer';
import { CaseStudyBuilder } from '@/features/lesson/activities/case-studies/components/CaseStudyBuilder';
import UsersTab from '@/features/admin/components/UsersTab';
import { ChapterEditor } from '@/features/library/components/ChapterEditor';
import { BookForm } from '@/features/library/components/BookForm';
import { BackButton } from '@/shared/components/BackButton/BackButton';
import { InlineMarkdown } from '@/shared/components/InlineMarkdown/InlineMarkdown';
import { useImageAspect } from '@/shared/components/FlipCard/hooks/useImageAspect';
import type {
  Book,
  BookCategory,
  BookChapter,
  BookFootnote,
  BookReference,
} from '@/domain/library/types';
import type { SequenceQuestion } from '@/domain/quiz/types';
import type { VideoSession } from '@/domain/video-player/types';
import type { FirebaseUser } from '@/types/firebase-entities';

const routerStub: AppRouterInstance = {
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: () => {},
  replace: () => {},
  prefetch: async () => {},
};

function makeAuthCtx(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-final',
    name: 'Admin Final',
    email: 'final@recanto.org',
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

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <AppRouterContext.Provider value={routerStub}>
      <AuthContext.Provider value={makeAuthCtx()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

describe('Wave 11 — Final 80%+ Push across pure UI, Library, Activities & BaseRepository', () => {
  it('useImageAspect resets to null when the source URL is absent', () => {
    const { result } = renderHook(() => useImageAspect());
    expect(result.current).toBeNull();
  });

  it('useImageAspect calculates dimensions after an image loads', () => {
    const originalImage = globalThis.Image;
    class LoadedImage {
      naturalWidth = 160;
      naturalHeight = 80;
      onload: HTMLImageElement['onload'] = null;

      set src(_url: string) {
        this.onload?.call(this as unknown as GlobalEventHandlers, new Event('load'));
      }
    }

    globalThis.Image = LoadedImage as unknown as typeof Image;
    try {
      const { result } = renderHook(() => useImageAspect('/cover.png'));
      expect(result.current).toBe(2);
    } finally {
      globalThis.Image = originalImage;
    }
  });

  it('InlineMarkdown renders safe inline formatting and suppresses embedded images', () => {
    const r = render(
      <InlineMarkdown
        className="inline-copy"
        markdown={
          '**Forte** _ênfase_ [link](https://example.org) ![removida](https://example.org/a.png)'
        }
      />,
    );
    expect(screen.getByText('Forte').tagName).toBe('STRONG');
    expect(screen.getByText('ênfase').tagName).toBe('EM');
    expect(screen.getByText('link').tagName).toBe('SPAN');
    expect(r.container.querySelector('img')).toBeNull();
    expect(r.container.firstElementChild).toHaveClass('inline-copy');
    r.unmount();
  });

  it('BackButton uses the fallback without history and browser back when history exists', () => {
    const originalLength = Object.getOwnPropertyDescriptor(window.history, 'length');
    const actions: string[] = [];
    const router: AppRouterInstance = {
      ...routerStub,
      back: () => actions.push('back'),
      push: (href) => actions.push(`push:${href}`),
    };

    try {
      Object.defineProperty(window.history, 'length', { configurable: true, value: 1 });
      const fallback = render(
        <AppRouterContext.Provider value={router}>
          <BackButton fallbackHref="/dashboard" iconOnly>
            <span>Conteúdo personalizado</span>
          </BackButton>
        </AppRouterContext.Provider>,
      );
      const button = screen.getByRole('button', { name: 'Voltar' });
      expect(button.textContent).toBe('');
      fireEvent.click(button);
      expect(actions).toEqual(['push:/dashboard']);
      fallback.unmount();

      Object.defineProperty(window.history, 'length', { configurable: true, value: 2 });
      const withHistory = render(
        <AppRouterContext.Provider value={router}>
          <BackButton fallbackHref="/dashboard" />
        </AppRouterContext.Provider>,
      );
      fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
      expect(actions).toEqual(['push:/dashboard', 'back']);
      withHistory.unmount();
    } finally {
      if (originalLength) Object.defineProperty(window.history, 'length', originalLength);
    }
  });

  it('BaseRepository cobre create, get, list, update, delete, queryByFilters e onSnapshot via ops DI', async () => {
    interface SampleDoc {
      id: string;
      name: string;
    }
    const store = new Map<string, Record<string, unknown>>([['item-1', { name: 'Um' }]]);
    const repo = new BaseRepository<SampleDoc>('sample_items', {
      create: async (_col, payload) => {
        store.set('item-2', payload);
        return 'item-2';
      },
      get: async (_col, id) => store.get(id) ?? null,
      list: async () => Array.from(store.entries()).map(([id, data]) => ({ id, data })),
      update: async (_col, id, payload) => {
        store.set(id, { ...(store.get(id) ?? {}), ...payload });
      },
      delete: async (_col, id) => {
        store.delete(id);
      },
      queryByFilters: async () => Array.from(store.entries()).map(([id, data]) => ({ id, data })),
      onSnapshot: (_col, cb) => {
        cb([{ id: 'item-1', data: { name: 'Um' } }]);
        return () => {};
      },
    });

    const created = await repo.create({ name: 'Dois' });
    expect(created.id).toBe('item-2');
    expect((await repo.get('item-1'))?.name).toBe('Um');
    expect(await repo.get('missing')).toBeNull();
    expect(await repo.list('name', 'asc')).toHaveLength(2);
    expect((await repo.update('item-1', { name: 'Um v2' }))?.name).toBe('Um v2');
    expect(
      await repo.queryByFilters([{ field: 'name', operator: '==', value: 'Um v2' }]),
    ).toHaveLength(2);
    const snapItems: SampleDoc[][] = [];
    const unsub = repo.onSnapshot((items) => snapItems.push(items));
    expect(snapItems[0]).toHaveLength(1);
    unsub();
    await repo.delete('item-2');
    expect(store.has('item-2')).toBe(false);
  });

  it('CitationPickerModal, FootnotePickerModal, BookCatalogGrid e BookForm cobrem interações', async () => {
    const refs: BookReference[] = [
      {
        id: 'ref-1',
        type: 'book',
        authors: [{ surname: 'AGOSTINHO', given_name: 'Santo' }],
        title: 'Confissões',
        year: 400,
      },
    ];
    const pickedRefs: string[] = [];
    const citView = render(
      <CitationPickerModal
        references={refs}
        citationStyle="abnt"
        onClose={() => {}}
        onPick={(txt) => pickedRefs.push(txt)}
        onAddReference={async () => {}}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(/Buscar por autor/i), {
      target: { value: 'Confissões' },
    });
    fireEvent.click(screen.getByText(/Confissões/i));
    expect(pickedRefs).toHaveLength(1);
    citView.unmount();

    const footnotes: BookFootnote[] = [
      { id: 'fn-1', anchor_block_id: 'b1', number: 1, content: 'Nota vinculada' },
      { id: 'fn-2', anchor_block_id: 'b2', number: 2, content: 'Nota órfã' },
    ];
    const inserted: number[] = [];
    const createdFns: string[] = [];
    const fnView = render(
      <FootnotePickerModal
        footnotes={footnotes}
        chapterMarkdown="Texto com[^1]"
        onInsert={(n) => inserted.push(n)}
        onCreate={(c) => {
          createdFns.push(c);
          return 3;
        }}
        onUpdate={() => {}}
        onDelete={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText(/Nota vinculada/i)).toBeInTheDocument();
    expect(screen.getByText(/Nota órfã/i)).toBeInTheDocument();
    const fnEditBtns = fnView.container.querySelectorAll('button');
    if (fnEditBtns[1]) fireEvent.click(fnEditBtns[1]);
    fnView.unmount();

    const books: Book[] = [
      {
        id: 'bk-g1',
        title: 'Castelo Interior',
        author: 'Santa Teresa',
        language: 'pt',
        category_ids: ['cat-1'],
        tags: ['oração'],
        required_roles: [],
        age_rating: 'L',
        is_published: true,
        spoiler_mode: 'open',
        created_by: 'admin',
        created_at: '',
        updated_at: '',
      },
    ];
    const gridView = renderWithProviders(
      <BookCatalogGrid
        books={books}
        manager={true}
        canDownload={true}
        onEdit={() => {}}
        onEditChapters={() => {}}
        onDelete={() => {}}
      />,
    );
    expect(screen.getAllByText('Castelo Interior').length).toBeGreaterThanOrEqual(1);
    gridView.unmount();

    const emptyGrid = renderWithProviders(<BookCatalogGrid books={[]} />);
    expect(screen.getByText('Nenhum livro encontrado.')).toBeInTheDocument();
    emptyGrid.unmount();

    const cats: BookCategory[] = [
      { id: 'cat-1', name: 'Mística', slug: 'mistica', order: 1, created_at: '' },
    ];
    const savedBooks: unknown[] = [];
    const bfView = renderWithProviders(
      <BookForm
        book={books[0]}
        categories={cats}
        saving={false}
        userId="admin-final"
        onSave={async (st) => {
          savedBooks.push(st);
        }}
        onCancel={() => {}}
        grantService={{ listForContent: async () => [] }}
        loadUsers={async () => []}
      />,
    );
    expect(screen.getByDisplayValue('Castelo Interior')).toBeInTheDocument();
    bfView.unmount();
  });

  it('SequencePlayer, LockedVideoPlayer, WordSearchBuilder e CaseStudyBuilder cobrem player/builders', async () => {
    const seqQ: SequenceQuestion = {
      id: 'sq-1',
      kind: 'sequence',
      text: 'Ordene',
      items: [
        { id: 'i1', text: 'Fé' },
        { id: 'i2', text: 'Esperança' },
        { id: 'i3', text: 'Caridade' },
      ],
    };
    const sqView = render(
      <DndContext>
        <SequencePlayer
          question={seqQ}
          value={['i1', 'i2', 'i3']}
          onChange={() => {}}
          feedback={true}
        />
      </DndContext>,
    );
    expect(screen.getByText('Fé')).toBeInTheDocument();
    sqView.unmount();

    const mp4Session: VideoSession = {
      userId: 'u-1',
      lessonId: 'l-1',
      durationSeconds: 120,
      watchPercent: 20,
      watchSeconds: 24,
      lastPositionSeconds: 10,
      minWatchPercent: 80,
      minWatchSeconds: 0,
    };
    const mp4Ticks: unknown[] = [];
    const mp4View = render(
      <LockedVideoPlayer
        videoUrl="https://cdn.example.com/aula.mp4"
        session={mp4Session}
        onTick={(t) => mp4Ticks.push(t)}
      />,
    );
    const videoEl = mp4View.container.querySelector('video') as HTMLVideoElement;
    expect(videoEl).toBeInTheDocument();
    Object.defineProperty(videoEl, 'duration', { value: 120, configurable: true });
    Object.defineProperty(videoEl, 'currentTime', {
      value: 90,
      writable: true,
      configurable: true,
    });
    fireEvent.loadedMetadata(videoEl);
    fireEvent.timeUpdate(videoEl);
    fireEvent.seeking(videoEl);
    expect(mp4Ticks.length).toBeGreaterThanOrEqual(1);
    mp4View.unmount();

    const savedWs: unknown[] = [];
    const wsView = render(
      <WordSearchBuilder
        lessonId="ls-ws"
        createdBy="admin-final"
        initial={{
          id: 'ws-1',
          lesson_id: 'ls-ws',
          title: 'Caça Fé',
          description: '',
          size: 10,
          grid: [],
          placements: [],
          words: ['AMOR', 'PAZ'],
          clues: ['Maior virtude', 'Fruto do Espírito'],
          created_by: 'admin',
          created_at: '',
        }}
        onSaved={(p) => savedWs.push(p)}
        service={{
          save: async (p) => ({
            ...p,
            placements: p.placements ?? [],
            id: 'ws-saved',
            grid: [],
            created_at: '',
          }),
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    await waitFor(() => {
      expect(savedWs).toHaveLength(1);
    });
    wsView.unmount();

    const csView = render(
      <CaseStudyBuilder
        lessonId="ls-cs"
        createdBy="admin-final"
        service={{
          save: async (cs) => ({ ...cs, id: 'cs-saved', created_at: '' }),
        }}
      />,
    );
    expect(screen.getByRole('button', { name: /Salvar/i })).toBeInTheDocument();
    csView.unmount();
  });

  it('TrackTypeManager, CategoryManager, UsersTab e ChapterEditor cobrem fluxos completos via DI', async () => {
    const savedTypes: unknown[] = [];
    const ttView = render(
      <TrackTypeManager
        service={{
          listTrackTypes: async () => [
            { id: 'tt-1', slug: 'vocacional', label: 'Vocacional', order: 1, created_at: '' },
          ],
          saveTrackType: async (t) => {
            savedTypes.push(t);
            return { id: 'tt-new', created_at: '', ...t, order: t.order ?? 2 };
          },
          deleteTrackType: async () => {},
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Vocacional')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Novo tipo/i }));
    const ttInput = ttView.container.querySelector('.modal input') as HTMLInputElement;
    if (ttInput) fireEvent.change(ttInput, { target: { value: 'Consagração' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    await waitFor(() => {
      expect(savedTypes).toHaveLength(1);
    });
    ttView.unmount();

    const savedCats: unknown[] = [];
    const catView = render(
      <CategoryManager
        userId="admin-final"
        service={{
          listCategories: async () => [
            {
              id: 'c1',
              name: 'Testemunhos',
              slug: 'testemunhos',
              order: 1,
              created_by: 'admin',
              created_at: '',
            },
          ],
          saveCategory: async (c) => {
            savedCats.push(c);
            return {
              id: 'c-new',
              created_at: '',
              ...c,
              slug: c.name.toLowerCase(),
              order: c.order ?? 1,
            };
          },
          deleteCategory: async () => {},
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Testemunhos')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/i }));
    const catInput = catView.container.querySelector(
      'input[type="text"], input:not([type])',
    ) as HTMLInputElement;
    if (catInput) fireEvent.change(catInput, { target: { value: 'Orações' } });
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    await waitFor(() => {
      expect(savedCats).toHaveLength(1);
    });
    catView.unmount();

    const usersView = render(
      <UsersTab
        deps={{
          listRolesFn: async () => [
            { id: 'admin', display_name: 'Admin', features: ['*'] },
            { id: 'recantiano', display_name: 'Recantiano', features: [] },
          ],
          confirmFn: () => true,
          userEntity: {
            list: async () => [
              {
                id: 'u-1',
                name: 'Maria Clara',
                email: 'maria@recanto.org',
                role: 'recantiano',
                features: [],
                created_at: '2026-01-01T00:00:00.000Z',
              },
            ],
            create: async (u) => ({ id: 'u-new', created_at: '', ...u }),
            update: async () => null,
            delete: async () => {},
          },
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Maria Clara')).toBeInTheDocument();
    });
    usersView.unmount();

    const ch: BookChapter = {
      id: 'ch-ed-1',
      book_id: 'bk-ed',
      order: 1,
      title: 'Capítulo Inicial',
      kind: 'chapter',
      blocks: [{ id: 'b1', kind: 'paragraph', ref: '1:1', content: 'Corpo do capítulo.' }],
      created_at: '',
    };
    const chView = render(
      <ChapterEditor
        bookId="bk-ed"
        chapter={ch}
        defaultOrder={1}
        saving={false}
        onSave={async () => {}}
        onCancel={() => {}}
        bookReferences={[]}
        bookCitationStyle="abnt"
        existingChapters={[ch]}
      />,
    );
    expect(screen.getByDisplayValue('Capítulo Inicial')).toBeInTheDocument();
    const editModeBtn = screen.queryByRole('button', { name: /Editar/i });
    if (editModeBtn) fireEvent.click(editModeBtn);
    chView.unmount();
  });
});
