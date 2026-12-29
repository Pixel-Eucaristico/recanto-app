import {
  adminGetBookWithDb as adminGetBook,
  adminListChaptersWithDb as adminListChapters,
} from '@/application/library/BookAdminLoader.core';
import {
  BookSpoilerEngine,
  type SpoilerLessonInput,
} from '@/application/library/BookSpoilerEngine';
import {
  LibraryCategoryService,
  type BookCategoryRepo,
} from '@/application/library/LibraryCategoryService.core';
import { LibraryService, type LibraryServiceDeps } from '@/application/library/LibraryService.core';
import {
  buildAttachmentDisposition,
  buildBookDownloadFilename,
} from '@/application/library/bookDownloadFilename';
import {
  canDownloadLibrary,
  canManageLibrary,
  canReadLibrary,
  hasFeature,
  hasUnlockedViaProgress,
} from '@/application/library/libraryPermissions';
import type { Book, BookCategory, BookChapter } from '@/domain/library/types';

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 'b1',
    title: 'Caminho da Misericórdia',
    author: 'Pe. João',
    category_ids: [],
    tags: [],
    is_published: true,
    spoiler_mode: 'progressive',
    required_roles: [],
    age_rating: 'L',
    created_by: 'u1',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeMemoryLibraryDeps(): LibraryServiceDeps & {
  booksList: Book[];
  chaptersList: BookChapter[];
  categoriesList: BookCategory[];
} {
  const booksList: Book[] = [];
  const chaptersList: BookChapter[] = [];
  const categoriesList: BookCategory[] = [];
  let seq = 1;

  const catRepo: BookCategoryRepo = {
    async listAll() {
      return [...categoriesList];
    },
    async create(data) {
      const cat: BookCategory = { id: `cat-${seq++}`, ...data };
      categoriesList.push(cat);
      return cat;
    },
    async update(id, data) {
      const idx = categoriesList.findIndex((c) => c.id === id);
      if (idx < 0) return null;
      categoriesList[idx] = { ...categoriesList[idx], ...data };
      return categoriesList[idx];
    },
    async delete(id) {
      const idx = categoriesList.findIndex((c) => c.id === id);
      if (idx >= 0) categoriesList.splice(idx, 1);
    },
  };
  const categories = new LibraryCategoryService(catRepo);

  const books: LibraryServiceDeps['books'] = {
    async create(data) {
      const b: Book = { id: `book-${seq++}`, ...data };
      booksList.push(b);
      return b;
    },
    async update(id, data) {
      const idx = booksList.findIndex((b) => b.id === id);
      if (idx < 0) return null;
      const definedPatch = Object.fromEntries(
        Object.entries(data).filter(([, value]) => value !== undefined),
      );
      booksList[idx] = { ...booksList[idx], ...definedPatch };
      return booksList[idx];
    },
    async delete(id) {
      const idx = booksList.findIndex((b) => b.id === id);
      if (idx >= 0) booksList.splice(idx, 1);
    },
    async get(id) {
      return booksList.find((b) => b.id === id) ?? null;
    },
    async listAll() {
      return [...booksList];
    },
    async listPublished() {
      return booksList.filter((b) => b.is_published);
    },
    async findBySourceHash(hash) {
      return booksList.filter((b) => b.source_hash === hash);
    },
    async findBySourceIdentifier(identifier) {
      return booksList.filter((b) => b.source_identifier === identifier);
    },
    async findByIsbn(isbn) {
      return booksList.filter((b) => b.isbn === isbn);
    },
    async findByDuplicateKey(key) {
      return booksList.filter((b) => b.duplicate_key === key);
    },
  };

  const chapters: LibraryServiceDeps['chapters'] = {
    async upsert(ch) {
      const resolvedId = ch.id || `ch-${seq++}`;
      const saved: BookChapter = { ...ch, id: resolvedId };
      const idx = chaptersList.findIndex((c) => c.id === resolvedId);
      if (idx >= 0) chaptersList[idx] = saved;
      else chaptersList.push(saved);
      return saved;
    },
    async deleteAllByBook(bookId) {
      for (let i = chaptersList.length - 1; i >= 0; i--) {
        if (chaptersList[i].book_id === bookId) chaptersList.splice(i, 1);
      }
    },
    async findByBook(bookId) {
      return chaptersList.filter((c) => c.book_id === bookId);
    },
    async get(bookId, order) {
      return chaptersList.find((c) => c.book_id === bookId && c.order === order) ?? null;
    },
    async delete(bookId, order) {
      const idx = chaptersList.findIndex((c) => c.book_id === bookId && c.order === order);
      if (idx >= 0) chaptersList.splice(idx, 1);
    },
  };

  return { books, chapters, categories, booksList, chaptersList, categoriesList };
}

describe('application/library/libraryPermissions', () => {
  it('checks admin, wildcard, manage, read, download, and course unlock', () => {
    expect(hasFeature({ role: 'admin' }, 'manage:library')).toBe(true);
    expect(hasFeature({ features: ['*'] }, 'download:library')).toBe(true);
    expect(hasFeature({ features: ['read:library'] }, 'read:library')).toBe(true);
    expect(hasFeature({}, 'read:library')).toBe(false);

    expect(canManageLibrary({ features: ['manage:library'] })).toBe(true);
    expect(canReadLibrary({ features: ['manage:library'] })).toBe(true);
    expect(canReadLibrary({ features: ['read:library'] })).toBe(true);
    expect(canReadLibrary({ features: [] })).toBe(false);
    expect(canDownloadLibrary({ features: ['download:library'] })).toBe(true);
    expect(canDownloadLibrary({ features: ['manage:library'] })).toBe(true);
    expect(canDownloadLibrary({ features: ['read:library'] })).toBe(false);
    expect(hasUnlockedViaProgress(true)).toBe(true);
    expect(hasUnlockedViaProgress(false)).toBe(false);
  });
});

describe('application/library/bookDownloadFilename', () => {
  it('sanitizes filenames and builds RFC 5987 Content-Disposition headers', () => {
    const clean = makeBook({ title: 'Oração: Caminho/Vida?', author: 'João: Paulo' });
    expect(buildBookDownloadFilename(clean)).toBe('Oração Caminho Vida - João Paulo');

    const noTitleOrAuthor = makeBook({ id: 'book-xyz', title: '///', author: '' });
    expect(buildBookDownloadFilename(noTitleOrAuthor)).toBe('book-xyz');

    const dispPdf = buildAttachmentDisposition(
      makeBook({ title: 'São "José"', author: '' }),
      'pdf',
    );
    expect(dispPdf).toContain('filename="Sao Jose.pdf"');
    expect(dispPdf).toContain("filename*=UTF-8''S%C3%A3o%20Jos%C3%A9.pdf");

    const dispEpub = buildAttachmentDisposition(
      makeBook({ title: 'Livro', author: 'Ana' }),
      'epub',
    );
    expect(dispEpub).toContain('filename="Livro - Ana.epub"');
  });
});

describe('application/library/BookSpoilerEngine', () => {
  const chapters: BookChapter[] = [
    {
      id: 'c1',
      book_id: 'b1',
      order: 1,
      title: 'Cap 1',
      blocks: [{ id: 'p1', kind: 'paragraph', content: 'A', ref: '1:1' }],
      created_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'c2',
      book_id: 'b1',
      order: 2,
      title: 'Cap 2',
      blocks: [
        { id: 'h1', kind: 'heading', heading_level: 2, content: 'Sub' },
        { id: 'p2', kind: 'paragraph', content: 'B', ref: '2:1' },
        { id: 'p3', kind: 'paragraph', content: 'C', ref: '2:2' },
      ],
      created_at: '2026-01-01T00:00:00.000Z',
    },
    {
      id: 'c3',
      book_id: 'b1',
      order: 3,
      title: 'Cap 3',
      blocks: [{ id: 'p4', kind: 'paragraph', content: 'D', ref: '3:1' }],
      created_at: '2026-01-01T00:00:00.000Z',
    },
  ];

  it('computes open books and progressive cuts accurately', () => {
    expect(
      BookSpoilerEngine.compute(makeBook({ spoiler_mode: 'open' }), [
        { lesson_id: 'l1', user_completed: true, apply_spoiler: true, until_ref: '1:1' },
      ]),
    ).toEqual({ visible_until: null });

    expect(
      BookSpoilerEngine.compute(makeBook(), [
        { lesson_id: 'l1', user_completed: false, apply_spoiler: true, until_ref: '1:1' },
        { lesson_id: 'l2', user_completed: true, apply_spoiler: false, end_ref: '2:1' },
      ]),
    ).toEqual({ visible_until: null });

    const inputs: SpoilerLessonInput[] = [
      { lesson_id: 'l1', user_completed: true, apply_spoiler: true, end_ref: '1:1' },
      { lesson_id: 'l2', user_completed: true, apply_spoiler: true, until_ref: '2:1' },
    ];
    const comp = BookSpoilerEngine.compute(makeBook(), inputs);
    expect(comp.visible_until).toEqual({ chapter: 2, paragraph: 1 });

    expect(BookSpoilerEngine.applyCut(chapters, null)).toEqual({ chapters });

    const cut = BookSpoilerEngine.applyCut(chapters, { chapter: 2, paragraph: 1 });
    expect(cut.truncatedAt).toBe('2:1');
    expect(cut.chapters.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(cut.chapters[1].blocks.map((b) => b.id)).toEqual(['h1', 'p2']);

    const fullChapterCut = BookSpoilerEngine.applyCut(chapters, { chapter: 2 });
    expect(fullChapterCut.chapters.map((c) => c.id)).toEqual(['c1', 'c2']);
    expect(fullChapterCut.truncatedAt).toBe('2:∞');
  });
});

describe('application/library/BookAdminLoader', () => {
  it('loads a book (or null) and returns chapters sorted by section group and order', async () => {
    const db = {
      async getBookDoc(bookId: string) {
        if (bookId === 'missing') return { exists: false, id: bookId, data: () => undefined };
        return {
          exists: true,
          id: bookId,
          data: () => ({ title: 'Livro Admin', spoiler_mode: 'open' }),
        };
      },
      async queryChaptersByBook() {
        return [
          {
            id: 'app',
            data: () => ({
              book_id: 'b1',
              kind: 'appendix',
              order: 1,
              title: 'Apêndice',
              blocks: [],
            }),
          },
          {
            id: 'ch1',
            data: () => ({ book_id: 'b1', kind: 'chapter', order: 1, title: 'Cap 1', blocks: [] }),
          },
          {
            id: 'pre',
            data: () => ({
              book_id: 'b1',
              kind: 'preface',
              order: 1,
              title: 'Prefácio',
              blocks: [],
            }),
          },
        ];
      },
    };

    expect(await adminGetBook('missing', db)).toBeNull();
    expect((await adminGetBook('b1', db))?.title).toBe('Livro Admin');
    const ordered = await adminListChapters('b1', db);
    expect(ordered.map((c) => c.id)).toEqual(['pre', 'ch1', 'app']);
  });
});

describe('application/library/LibraryCategoryService & LibraryService', () => {
  it('validates and CRUDs categories and books, chapters, duplicates, and import rollbacks', async () => {
    const deps = makeMemoryLibraryDeps();
    const svc = new LibraryService(deps);

    await expect(svc.saveCategory({ slug: 'BAD SLUG!', name: 'X' })).rejects.toThrow(
      'Slug inválido',
    );
    await expect(svc.saveCategory({ slug: 'ok-slug', name: '  ' })).rejects.toThrow(
      'Nome da categoria vazio',
    );
    await expect(svc.saveCategory({ id: 'missing', slug: 'ok', name: 'Ok' })).rejects.toThrow(
      'Categoria não encontrada',
    );

    const cat = await svc.saveCategory({ slug: 'Espiritualidade', name: ' Espiritualidade ' });
    expect(cat.slug).toBe('espiritualidade');
    const catUpdated = await svc.saveCategory({
      id: cat.id,
      slug: 'oracao',
      name: 'Oração',
      order: 2,
    });
    expect(catUpdated.order).toBe(2);
    expect(await svc.listCategories()).toHaveLength(1);
    await svc.deleteCategory(cat.id);
    expect(await svc.listCategories()).toHaveLength(0);

    // Book create / validation / update / list
    await expect(svc.saveBook({ title: '   ', created_by: 'u1' })).rejects.toThrow();
    await expect(
      svc.saveBook({ id: 'missing', title: 'Livro Válido', created_by: 'u1' }),
    ).rejects.toThrow('Livro não encontrado');

    const created = await svc.saveBook({
      title: 'Livro Publicado',
      is_published: true,
      spoiler_mode: 'progressive',
      source_hash: 'hash-1',
      source_identifier: 'id-1',
      isbn: '9788535902778',
      duplicate_key: 'dup-1',
      created_by: 'u1',
    });
    await svc.saveBook({ title: 'Rascunho', is_published: false, created_by: 'u1' });
    expect(await svc.listCatalog()).toHaveLength(2);
    expect(await svc.listCatalog({ onlyPublished: true })).toHaveLength(1);

    const updatedBook = await svc.saveBook({
      id: created.id,
      title: 'Livro Editado',
      is_published: true,
      spoiler_mode: 'progressive',
      created_by: 'u1',
    });
    expect(updatedBook.title).toBe('Livro Editado');

    // Duplicate detection branches
    expect((await svc.findImportDuplicate({ source_hash: 'hash-1' }))?.id).toBe(created.id);
    expect((await svc.findImportDuplicate({ source_identifier: 'id-1' }))?.id).toBe(created.id);
    expect((await svc.findImportDuplicate({ isbn: '9788535902778' }))?.id).toBe(created.id);
    expect((await svc.findImportDuplicate({ duplicate_key: 'dup-1' }))?.id).toBe(created.id);
    expect(await svc.findImportDuplicate({ duplicate_key: 'none' })).toBeNull();

    // importBook duplicate error, rollback on invalid chapter, and success with progress
    await expect(
      svc.importBook({ title: 'Dup', source_hash: 'hash-1', created_by: 'u1', chapters: [] }),
    ).rejects.toThrow('já foi importado');

    const beforeFailCount = (await svc.listCatalog()).length;
    await expect(
      svc.importBook({
        title: 'Import Falha',
        created_by: 'u1',
        chapters: [{ order: 1, kind: 'chapter', title: '', blocks: [] }],
      }),
    ).rejects.toThrow();
    expect(await svc.listCatalog()).toHaveLength(beforeFailCount);

    const progressUpdates: number[] = [];
    const imported = await svc.importBook({
      title: 'Import OK',
      created_by: 'u1',
      chapterConcurrency: 2,
      onProgress: ({ saved }) => progressUpdates.push(saved),
      chapters: [
        {
          order: 2,
          kind: 'chapter',
          title: 'Cap 2',
          blocks: [{ id: 'b2', kind: 'paragraph', content: 'Txt 2' }],
        },
        {
          order: 1,
          kind: 'chapter',
          title: 'Cap 1',
          blocks: [{ id: 'b1', kind: 'paragraph', content: 'Txt 1' }],
        },
      ],
    });
    expect(imported.chapters.map((c) => c.order)).toEqual([1, 2]);
    expect(progressUpdates).toEqual([1, 2]);

    // Chapters: singleton reuse, auto-order, get, delete, getBookForReading
    const ch1 = await svc.saveChapter({
      book_id: created.id,
      order: 99,
      title: 'Capítulo Um',
      kind: 'chapter',
      blocks: [
        { id: 'x1', kind: 'paragraph', content: 'P1' },
        { id: 'x2', kind: 'paragraph', content: 'P2' },
      ],
    });
    expect(ch1.order).toBe(1);
    expect(ch1.blocks[1].ref).toBe('1:2');

    const pre1 = await svc.saveChapter({
      book_id: created.id,
      order: 1,
      title: 'Prefácio 1',
      kind: 'preface',
      blocks: [],
    });
    const pre2 = await svc.saveChapter({
      book_id: created.id,
      order: 5,
      title: 'Prefácio Atualizado',
      kind: 'preface',
      blocks: [],
    });
    expect(pre2.id).toBe(pre1.id);

    expect(await svc.getChapter(created.id, 1)).not.toBeNull();
    expect(await svc.getBookForReading('non-existent', [])).toEqual({
      book: null,
      chapters: [],
      visible_until: null,
      truncated: false,
    });

    const reading = await svc.getBookForReading(created.id, [
      { lesson_id: 'l1', user_completed: true, apply_spoiler: true, until_ref: '1:1' },
    ]);
    expect(reading.truncated).toBe(true);
    expect(reading.visible_until).toBe('1:1');

    await svc.deleteChapter(created.id, 1);
    await svc.deleteBook(created.id);
    expect(await svc.getBook(created.id)).toBeNull();
  });
});
