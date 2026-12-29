/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import {
  handleLibraryEpubGet,
  handleLibraryPdfGet,
  type AuthedLibraryUser,
  type LibraryDownloadDeps,
  type PdfLibAdapter,
  type TypstPdfCompiler,
} from '@/app/api/library/libraryDownload.core';
import type { Book, BookChapter } from '@/domain/library/types';

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 'b1',
    title: 'Livro Teste',
    author: 'Autor',
    language: 'pt',
    category_ids: [],
    tags: [],
    is_published: true,
    spoiler_mode: 'open',
    required_roles: [],
    age_rating: 'L',
    created_by: 'u1',
    created_at: '2026-01-01',
    ...overrides,
  };
}

function makeChapter(order: number): BookChapter {
  return {
    id: `ch-${order}`,
    book_id: 'b1',
    order,
    title: `Capítulo ${order}`,
    kind: 'chapter',
    blocks: [{ id: `blk-${order}`, kind: 'paragraph', content: 'Texto', ref: `${order}:1` }],
    created_at: '2026-01-01',
  };
}

function makeBaseDeps(
  user: AuthedLibraryUser | null,
  book: Book | null = makeBook(),
): LibraryDownloadDeps {
  return {
    verifyRequest: async () => user,
    userHasProgress: async () => false,
    getBook: async () => book,
    userHasGrant: async () => false,
    listChapters: async () => [makeChapter(1), makeChapter(2)],
    fetchAssetBuffer: async () => Buffer.from('img'),
  };
}

describe('app/api/library/[bookId]/epub & pdf core', () => {
  it('enforces 401, 403 permission/course/age gates, and 404 book not found', async () => {
    const req = new NextRequest('http://localhost/api/library/b1/epub');

    expect(
      (
        await handleLibraryEpubGet(req, 'b1', {
          ...makeBaseDeps(null),
          generateEpub: async () => Buffer.from('epub'),
        })
      ).status,
    ).toBe(401);

    expect(
      (
        await handleLibraryEpubGet(req, 'b1', {
          ...makeBaseDeps({ uid: 'u1', role: 'recantiano', features: ['read:library'] }),
          generateEpub: async () => Buffer.from('epub'),
        })
      ).status,
    ).toBe(403);

    expect(
      (
        await handleLibraryEpubGet(req, 'b1', {
          ...makeBaseDeps({ uid: 'u1', role: 'recantiano', features: ['download:library'] }),
          generateEpub: async () => Buffer.from('epub'),
        })
      ).status,
    ).toBe(403);

    expect(
      (
        await handleLibraryEpubGet(req, 'b1', {
          ...makeBaseDeps(
            { uid: 'u1', role: 'recantiano', features: ['download:library', 'read:library'] },
            null,
          ),
          generateEpub: async () => Buffer.from('epub'),
        })
      ).status,
    ).toBe(404);

    // Age gate rejection -> 403 with reason
    const ageBlocked = await handleLibraryEpubGet(req, 'b1', {
      ...makeBaseDeps(
        { uid: 'u1', role: 'recantiano', features: ['download:library', 'read:library'] },
        makeBook({ age_rating: '18' }),
      ),
      generateEpub: async () => Buffer.from('epub'),
    });
    expect(ageBlocked.status).toBe(403);
    expect((await ageBlocked.json()).reason).toBe('no_birthdate');
  });

  it('returns EPUB 200 with Content-Disposition for unlocked course user or admin', async () => {
    const req = new NextRequest('http://localhost/api/library/b1/epub');
    const res = await handleLibraryEpubGet(req, 'b1', {
      ...makeBaseDeps(
        { uid: 'u1', role: 'recantiano', features: ['download:library'] },
        makeBook({ cover_url: 'https://cdn.test/cover.jpg' }),
      ),
      userHasProgress: async () => true,
      generateEpub: async (_book, chapters, cover) => {
        expect(chapters).toHaveLength(2);
        expect(cover?.toString()).toBe('img');
        return Buffer.from('PK-epub-bytes');
      },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/epub+zip');
    expect(res.headers.get('Content-Disposition')).toContain('Livro Teste - Autor.epub');
  });

  it('compiles PDF in chunks, tracks failed chapters header, and returns 500 when 0 pages compile', async () => {
    const req = new NextRequest('http://localhost/api/library/b1/pdf');
    const originalError = console.error;
    console.error = () => {};

    try {
      let copiedCount = 0;
      const fakePdfLib: PdfLibAdapter = {
        async create() {
          return {
            setTitle() {},
            setAuthor() {},
            setLanguage() {},
            async loadChunk(bytes) {
              return { pageCount: bytes.length, indices: [0] };
            },
            async copyFromChunk() {
              copiedCount++;
            },
            getPageCount: () => copiedCount,
            save: async () => new Uint8Array([1, 2, 3, 4]),
          };
        },
      };

      const compilerPartialFail: TypstPdfCompiler = {
        async generateWithMetadata(_b, [ch]) {
          if (ch.order === 2) throw new Error('typst syntax err');
          return {
            buffer: Buffer.from([10, 20]),
            tocEntries: [{ level: 2, title: 'Sub', page: 1 }],
          };
        },
        async generate() {
          return Buffer.from([10, 20, 30]);
        },
      };

      const okPdf = await handleLibraryPdfGet(req, 'b1', {
        ...makeBaseDeps(
          { uid: 'admin', role: 'admin', features: ['*'] },
          makeBook({ cover_url: 'https://c', back_cover_url: 'https://bc' }),
        ),
        pdfLib: fakePdfLib,
        loadPdfCompiler: async () => compilerPartialFail,
      });
      expect(okPdf.status).toBe(200);
      expect(okPdf.headers.get('X-Pdf-Engine')).toBe('typst');
      expect(JSON.parse(okPdf.headers.get('X-Failed-Chapters')!)).toHaveLength(1);

      const failCompiler: TypstPdfCompiler = {
        async generateWithMetadata() {
          throw new Error('broken');
        },
        async generate() {
          return Buffer.from([]);
        },
      };
      const emptyPdfLib: PdfLibAdapter = {
        async create() {
          return {
            setTitle() {},
            setAuthor() {},
            setLanguage() {},
            async loadChunk() {
              return { pageCount: 0, indices: [] };
            },
            async copyFromChunk() {},
            getPageCount: () => 0,
            save: async () => new Uint8Array(),
          };
        },
      };

      const errPdf = await handleLibraryPdfGet(req, 'b1', {
        ...makeBaseDeps({ uid: 'admin', role: 'admin', features: ['*'] }),
        pdfLib: emptyPdfLib,
        loadPdfCompiler: async () => failCompiler,
      });
      expect(errPdf.status).toBe(500);
    } finally {
      console.error = originalError;
    }
  });
});
