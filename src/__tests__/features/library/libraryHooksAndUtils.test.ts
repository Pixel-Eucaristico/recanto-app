import { act, renderHook, waitFor } from '@testing-library/react';
import { applyTextHighlights } from '@/features/library/components/BookReader/utils/applyTextHighlights';
import { getHeadingAnchorId } from '@/features/library/components/BookReader/utils/readerAnchors';
import { slugify } from '@/features/library/components/LibraryCategoryManager/utils/slugify';
import { exportBookClientSide } from '@/features/library/utils/clientBookExport';
import { useBookChapters } from '@/features/library/hooks/useBookChapters';
import { useBookTags } from '@/features/library/hooks/useBookTags';
import { useReadingHistory } from '@/features/library/hooks/useReadingHistory';
import { useBooksAdmin } from '@/features/library/hooks/useBooksAdmin';
import { useLibraryCategoryManager } from '@/features/library/components/LibraryCategoryManager/hooks/useLibraryCategoryManager';
import { useReadingProgress } from '@/features/library/hooks/useReadingProgress';
import { useBookAnnotations } from '@/features/library/hooks/useBookAnnotations';
import { useLibraryCatalog } from '@/features/library/hooks/useLibraryCatalog';
import type {
  Book,
  BookCategory,
  BookChapter,
  BookComment,
  BookHighlight,
  BookReadingProgress,
  BookTag,
} from '@/domain/library/types';

describe('Library Hooks & Utils', () => {
  it('applyTextHighlights, getHeadingAnchorId e slugify funcionam corretamente', () => {
    expect(getHeadingAnchorId(2, 'b1')).toBe('heading-2-b1');
    expect(slugify(' Espiritualidade Católica! ')).toBe('espiritualidade-catolica');

    const highlights: BookHighlight[] = [
      {
        id: 'h1',
        user_id: 'u1',
        book_id: 'b1',
        ref: '1:1',
        color: 'yellow',
        selected_text: 'amor',
        occurrence_index: 2,
        created_at: '',
      },
      {
        id: 'h2',
        user_id: 'u1',
        book_id: 'b1',
        ref: '1:1',
        color: 'blue',
        selected_text: 'Deus é amor',
        occurrence_index: 1,
        created_at: '',
      },
    ];
    const out = applyTextHighlights('Deus é amor e amor infinito.', highlights);
    expect(out).toContain('<mark class=');
    expect(out).toContain('Deus é amor');
  });

  it('exportBookClientSide exporta PDF e EPUB via DI e trata erro HTTP', async () => {
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:test';
    URL.revokeObjectURL = () => {};
    try {
      await exportBookClientSide('b1', 'pdf', {
        getIdToken: async () => 'tok-123',
        fetchFn: (async () =>
          ({
            ok: true,
            status: 200,
            headers: new Headers({ 'Content-Disposition': 'attachment; filename="livro.pdf"' }),
            blob: async () => new Blob(['pdf-bytes']),
            text: async () => 'pdf-bytes',
          }) as unknown as Response) as typeof fetch,
      });

      await expect(
        exportBookClientSide('b1', 'pdf', {
          getIdToken: async () => undefined,
          fetchFn: (async () =>
            ({
              ok: false,
              status: 500,
              headers: new Headers(),
              text: async () => 'fail',
            }) as unknown as Response) as typeof fetch,
        }),
      ).rejects.toThrow(/Falha ao gerar PDF/);

      const book: Book = {
        id: 'b1',
        title: 'Livro Teste',
        category_ids: [],
        tags: [],
        required_roles: [],
        age_rating: 'L',
        is_published: true,
        spoiler_mode: 'open',
        created_by: 'u1',
        created_at: '',
      };
      await exportBookClientSide('b1', 'epub', {
        library: {
          getBook: async () => book,
          listChapters: async () => [],
        },
        epubGenerator: {
          generate: async () => Buffer.from('epub-bytes'),
        },
      });
      await new Promise((resolve) => setTimeout(resolve, 1100));
    } finally {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it('useBookChapters, useBookTags, useBooksAdmin e useReadingHistory operam via DI', async () => {
    const ch: BookChapter = {
      id: 'c1',
      book_id: 'b1',
      order: 1,
      title: 'Cap 1',
      blocks: [],
      created_at: '',
    };
    let chaptersList = [ch];
    const chapService = {
      listChapters: async () => chaptersList,
      saveChapter: async (
        c: Parameters<
          typeof import('@/application/library/LibraryService').libraryService.saveChapter
        >[0],
      ) => {
        const saved = { ...ch, ...c, id: 'c2' };
        chaptersList = [...chaptersList, saved];
        return saved;
      },
      deleteChapter: async () => {
        chaptersList = [];
      },
    };
    const chapHook = renderHook(() => useBookChapters('b1', chapService));
    await waitFor(() => expect(chapHook.result.current.loading).toBe(false));
    expect(chapHook.result.current.chapters).toHaveLength(1);
    await act(async () => {
      await chapHook.result.current.saveChapter({
        book_id: 'b1',
        order: 2,
        title: 'Cap 2',
        blocks: [],
      });
    });
    await act(async () => {
      await chapHook.result.current.deleteChapter(1);
    });
    expect(chapHook.result.current.chapters).toHaveLength(0);

    const tagSample: BookTag = {
      id: 't1',
      user_id: 'u1',
      book_id: 'b1',
      chapter_order: 1,
      ref: '1:1',
      text: 'oração',
      color: 'yellow',
      created_at: '2025-01-01',
    };
    const tagRepo = {
      findByUserAndBook: async () => [tagSample],
      add: async (
        _u: string,
        _b: string,
        co: number,
        text: string,
        color: BookTag['color'],
        ref?: string,
      ) => ({
        ...tagSample,
        id: 't2',
        chapter_order: co,
        text,
        color,
        ref,
      }),
      update: async () => {},
      remove: async () => {},
    };
    const tagHook = renderHook(() => useBookTags('u1', 'b1', tagRepo));
    await waitFor(() => expect(tagHook.result.current.tags).toHaveLength(1));
    expect(tagHook.result.current.tagsForRef('1:1')).toHaveLength(1);
    expect(tagHook.result.current.tagsForChapter(1)).toHaveLength(1);
    await act(async () => {
      await tagHook.result.current.addTag(1, 'fé', 'blue', '1:2');
      await tagHook.result.current.updateTag('t1', 'oração contínua', 'green');
      await tagHook.result.current.removeTag('t2');
    });
    expect(tagHook.result.current.tags[0].text).toBe('oração contínua');

    const progList: BookReadingProgress[] = [
      {
        id: 'bp1',
        user_id: 'u1',
        book_id: 'b1',
        last_chapter_order: 1,
        percent: 40,
        updated_at: '',
      },
      {
        id: 'bp2',
        user_id: 'u1',
        book_id: 'b2',
        last_chapter_order: 3,
        percent: 100,
        updated_at: '',
      },
      {
        id: 'bp3',
        user_id: 'u1',
        book_id: 'b3',
        last_chapter_order: 0,
        percent: 0,
        updated_at: '',
      },
    ];
    const histRepo = { findByUser: async () => progList };
    const histHook = renderHook(() => useReadingHistory('u1', histRepo));
    await waitFor(() => expect(histHook.result.current.loading).toBe(false));
    expect(histHook.result.current.reading).toHaveLength(1);
    expect(histHook.result.current.completed).toHaveLength(1);
    expect(histHook.result.current.wantToRead).toHaveLength(1);

    let booksDb: Book[] = [
      {
        id: 'b1',
        title: 'Livro 1',
        category_ids: [],
        tags: [],
        required_roles: [],
        age_rating: 'L',
        is_published: true,
        spoiler_mode: 'open',
        created_by: 'u1',
        created_at: '',
      },
    ];
    const adminService = {
      listCatalog: async () => booksDb,
      saveBook: async (
        input: Parameters<
          typeof import('@/application/library/LibraryService').libraryService.saveBook
        >[0],
      ) => {
        const b = { ...booksDb[0], ...input, id: 'b2' };
        booksDb = [...booksDb, b];
        return b;
      },
      deleteBook: async (id: string) => {
        booksDb = booksDb.filter((b) => b.id !== id);
      },
    };
    const adminHook = renderHook(() => useBooksAdmin(adminService));
    await waitFor(() => expect(adminHook.result.current.loading).toBe(false));
    await act(async () => {
      await adminHook.result.current.save({
        title: 'Livro 2',
        category_ids: [],
        is_published: false,
        spoiler_mode: 'open',
        created_by: 'u1',
      });
      await adminHook.result.current.remove('b1');
    });
    expect(adminHook.result.current.books).toHaveLength(1);
  });

  it('useReadingProgress, useBookAnnotations, useLibraryCatalog e useLibraryCategoryManager funcionam via DI', async () => {
    const upserts: unknown[] = [];
    const progRepo = {
      get: async () => ({
        id: 'bp1',
        user_id: 'u1',
        book_id: 'b1',
        last_chapter_order: 1,
        last_ref: '1:1',
        percent: 50,
        updated_at: '',
      }),
      upsert: async (d: BookReadingProgress) => {
        upserts.push(d);
        return d;
      },
    };
    const progHook = renderHook(() => useReadingProgress('u1', 'b1', progRepo));
    await waitFor(() => expect(progHook.result.current.progress?.percent).toBe(50));
    await act(async () => {
      await progHook.result.current.saveBookmark('1:2', 1, 2);
      await progHook.result.current.completeReading(2);
    });
    expect(progHook.result.current.progress?.percent).toBe(100);
    expect(upserts).toHaveLength(2);

    const hl: BookHighlight = {
      id: 'h1',
      user_id: 'u1',
      book_id: 'b1',
      ref: '1:1',
      color: 'yellow',
      selected_text: 'fé',
      created_at: '',
    };
    const cm: BookComment = {
      id: 'c1',
      user_id: 'u1',
      book_id: 'b1',
      ref: '1:1',
      text: 'Nota',
      created_at: '',
      updated_at: '',
    };
    const annDeps = {
      highlightRepo: {
        findByUserAndBook: async () => [hl],
        add: async (
          _u: string,
          _b: string,
          r: string,
          color: BookHighlight['color'],
          selected_text: string,
          occurrence_index?: number,
        ) => ({
          ...hl,
          id: 'h2',
          ref: r,
          color,
          selected_text,
          occurrence_index,
        }),
        remove: async () => {},
      },
      commentRepo: {
        findByUserAndBook: async () => [cm],
        add: async (_u: string, _b: string, r: string, text: string) => ({
          ...cm,
          id: 'c2',
          ref: r,
          text,
        }),
        update: async () => {},
        remove: async () => {},
      },
      progressRepo: {
        updateHighlightCount: async () => {},
        updateNotesCount: async () => {},
      },
    };
    const annHook = renderHook(() => useBookAnnotations('u1', 'b1', annDeps));
    await waitFor(() => expect(annHook.result.current.highlights).toHaveLength(1));
    await act(async () => {
      await annHook.result.current.addHighlight('1:1', 'green', 'esperança', 1);
      await annHook.result.current.removeHighlight('h1');
      await annHook.result.current.addComment('1:1', 'Nova nota');
      await annHook.result.current.updateComment('c1', 'Editada');
      await annHook.result.current.removeComment('c2');
    });
    expect(annHook.result.current.commentsForRef('1:1')).toHaveLength(1);

    const catBook: Book = {
      id: 'b1',
      title: 'Caminho de Perfeição',
      author: 'Santa Teresa',
      category_ids: ['cat1'],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u1',
      created_at: '',
    };
    const grantedSet = new Set(['b1']);
    const catService = {
      listCatalog: async () => [catBook],
      listCategories: async () => [
        { id: 'cat1', name: 'Mística', slug: 'mistica', order: 0, created_at: '' },
      ],
    };
    const catProgRepo = {
      findByUser: async () => [
        {
          id: 'bp1',
          user_id: 'u1',
          book_id: 'b1',
          last_chapter_order: 1,
          percent: 20,
          updated_at: '',
        },
      ],
    };
    const catHook = renderHook(() =>
      useLibraryCatalog({
        userId: 'u1',
        bypassProgressGate: false,
        grantedIds: grantedSet,
        service: catService,
        progressRepo: catProgRepo,
      }),
    );
    await waitFor(() => expect(catHook.result.current.loading).toBe(false));
    expect(catHook.result.current.books).toHaveLength(1);
    act(() => {
      catHook.result.current.setSearch('teresa');
      catHook.result.current.setActiveCategoryId('cat1');
    });
    expect(catHook.result.current.books).toHaveLength(1);

    let catsDb: BookCategory[] = [
      { id: 'c1', name: 'Espiritualidade', slug: 'espiritualidade', order: 0, created_at: '' },
    ];
    const mgrService = {
      listCategories: async () => catsDb,
      saveCategory: async (
        c: Parameters<
          typeof import('@/application/library/LibraryService').libraryService.saveCategory
        >[0],
      ) => {
        const saved = { ...c, id: 'c2' } as BookCategory;
        catsDb = [...catsDb, saved];
        return saved;
      },
      deleteCategory: async (id: string) => {
        catsDb = catsDb.filter((c) => c.id !== id);
      },
    };
    const mgrHook = renderHook(() => useLibraryCategoryManager(mgrService));
    await waitFor(() => expect(mgrHook.result.current.loading).toBe(false));
    act(() => {
      mgrHook.result.current.openCreate();
      mgrHook.result.current.patchForm({ name: 'Liturgia' });
    });
    await act(async () => {
      await mgrHook.result.current.save();
    });
    expect(mgrHook.result.current.categories).toHaveLength(2);
    act(() => {
      mgrHook.result.current.setDeleteTarget(catsDb[0]);
    });
    await act(async () => {
      await mgrHook.result.current.confirmRemove();
    });
    expect(mgrHook.result.current.categories).toHaveLength(1);
  });
});
