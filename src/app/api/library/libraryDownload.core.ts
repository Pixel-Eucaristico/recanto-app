import { NextRequest, NextResponse } from 'next/server';
import { BookSpoilerEngine } from '@/application/library/BookSpoilerEngine';
import { CanonicalRefEntity } from '@/domain/library/entities/CanonicalRef';
import { buildAttachmentDisposition } from '@/application/library/bookDownloadFilename';
import { canDownloadLibrary, canReadLibrary } from '@/application/library/libraryPermissions';
import { evaluateAccess } from '@/shared/content-access/accessGate';
import type { Book, BookChapter } from '@/domain/library/types';
import type { Role } from '@/shared/types/role';

export interface AuthedLibraryUser {
  uid: string;
  role?: string | null;
  features?: string[];
  birthdate?: string;
}

export interface LibraryDownloadDeps {
  verifyRequest: (req: NextRequest) => Promise<AuthedLibraryUser | null>;
  userHasProgress: (userId: string, bookId: string) => Promise<boolean>;
  getBook: (bookId: string) => Promise<Book | null>;
  userHasGrant: (userId: string, bookId: string) => Promise<boolean>;
  listChapters: (bookId: string) => Promise<BookChapter[]>;
  fetchAssetBuffer?: (url: string) => Promise<Buffer | undefined>;
}

export interface DefaultLibraryAdminAdapters {
  verifyIdToken: (token: string) => Promise<{ uid: string }>;
  verifySession: () => Promise<AuthedLibraryUser | null>;
  getUserDoc: (uid: string) => Promise<{
    exists: boolean;
    data?: () => { role?: string | null; features?: string[]; birthdate?: string } | undefined;
  }>;
  hasReadingProgress: (userId: string, bookId: string) => Promise<boolean>;
  hasContentGrant: (userId: string, bookId: string) => Promise<boolean>;
  getBook: (bookId: string) => Promise<Book | null>;
  listChapters: (bookId: string) => Promise<BookChapter[]>;
}

export function buildLibraryDownloadDeps(
  adapters: DefaultLibraryAdminAdapters,
): LibraryDownloadDeps {
  return {
    verifyRequest: async (req: NextRequest): Promise<AuthedLibraryUser | null> => {
      const bearer = req.headers.get('authorization')?.replace('Bearer ', '');
      if (bearer) {
        try {
          const decoded = await adapters.verifyIdToken(bearer);
          const userDoc = await adapters.getUserDoc(decoded.uid);
          const data = userDoc.exists ? userDoc.data?.() : null;
          return {
            uid: decoded.uid,
            role: data?.role ?? null,
            features: data?.features ?? [],
            birthdate: data?.birthdate,
          };
        } catch {
          // Fall through to cookie session
        }
      }
      const session = await adapters.verifySession();
      if (!session) return null;
      return {
        uid: session.uid,
        role: session.role ?? null,
        features: session.features ?? [],
        birthdate: session.birthdate,
      };
    },
    userHasProgress: (userId, id) => adapters.hasReadingProgress(userId, id),
    getBook: (id) => adapters.getBook(id),
    userHasGrant: (userId, id) => adapters.hasContentGrant(userId, id),
    listChapters: (id) => adapters.listChapters(id),
  };
}

export async function createDefaultLibraryDownloadDeps(): Promise<LibraryDownloadDeps> {
  const [{ adminAuth, firestore }, { verifySession }, { adminGetBook, adminListChapters }] =
    await Promise.all([
      import('@/domains/auth/services/firebaseAdmin'),
      import('@/domains/auth/services/sessionService'),
      import('@/application/library/BookAdminLoader'),
    ]);

  return buildLibraryDownloadDeps({
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
    verifySession: async () => {
      const s = await verifySession();
      return s
        ? {
            uid: s.uid,
            role: (s as { role?: string | null }).role ?? null,
            features: (s as { features?: string[] }).features ?? [],
            birthdate: (s as { birthdate?: string }).birthdate,
          }
        : null;
    },
    getUserDoc: (uid) => firestore.collection('users').doc(uid).get(),
    hasReadingProgress: async (userId, id) => {
      const snap = await firestore.collection('book_reading_progress').doc(`${userId}_${id}`).get();
      return snap.exists;
    },
    hasContentGrant: async (userId, id) => {
      const snap = await firestore
        .collection('content_grants')
        .where('user_id', '==', userId)
        .where('content_id', '==', id)
        .where('content_type', '==', 'book')
        .limit(1)
        .get();
      return !snap.empty;
    },
    getBook: (id) => adminGetBook(id),
    listChapters: (id) => adminListChapters(id),
  });
}

export interface LibraryEpubDeps extends LibraryDownloadDeps {
  generateEpub: (book: Book, chapters: BookChapter[], coverBuffer?: Buffer) => Promise<Buffer>;
}

export interface TypstPdfCompiler {
  generateWithMetadata: (
    book: Book,
    chapters: BookChapter[],
    coverBuffer: Buffer | undefined,
    truncatedAt: string | undefined,
    backCoverBuffer: Buffer | undefined,
    opts: {
      skipCover?: boolean;
      skipToc?: boolean;
      skipBackCover?: boolean;
      startPageNumber?: number;
    },
  ) => Promise<{
    buffer: Buffer;
    tocEntries: Array<{ level: number; title: string; page: number }>;
  }>;
  generate: (
    book: Book,
    chapters: BookChapter[],
    coverBuffer: Buffer | undefined,
    truncatedAt: string | undefined,
    backCoverBuffer: Buffer | undefined,
    opts: {
      skipCover?: boolean;
      skipToc?: boolean;
      skipBackCover?: boolean;
      startPageNumber?: number;
      tocEntries?: Array<{ level: number; title: string; page: number }>;
    },
  ) => Promise<Buffer>;
}

export interface PdfLibAdapter {
  create: () => Promise<{
    setTitle: (title: string) => void;
    setAuthor: (author: string) => void;
    setLanguage: (lang: string) => void;
    loadChunk: (bytes: Uint8Array) => Promise<{ pageCount: number; indices: number[] }>;
    copyFromChunk: (src: unknown, indices: number[]) => Promise<void>;
    getPageCount: () => number;
    save: () => Promise<Uint8Array>;
  }>;
}

export interface LibraryPdfDeps extends LibraryDownloadDeps {
  loadPdfCompiler: () => Promise<TypstPdfCompiler>;
  pdfLib?: PdfLibAdapter;
}

async function defaultFetchAssetBuffer(url: string): Promise<Buffer | undefined> {
  try {
    const res = await fetch(url);
    if (res.ok) return Buffer.from(await res.arrayBuffer());
  } catch {
    // Proceed without asset
  }
  return undefined;
}

async function authorizeAndPrepare(
  req: NextRequest,
  bookId: string,
  deps: LibraryDownloadDeps,
): Promise<
  | { errorResponse: NextResponse }
  | {
      book: Book;
      chapters: BookChapter[];
      truncatedAt?: string;
      visibleUntilStr: string | null;
      coverBuffer?: Buffer;
      backCoverBuffer?: Buffer;
    }
> {
  const user = await deps.verifyRequest(req);
  if (!user) {
    return { errorResponse: NextResponse.json({ error: 'Não autorizado' }, { status: 401 }) };
  }

  if (!canDownloadLibrary(user)) {
    return {
      errorResponse: NextResponse.json(
        { error: 'Sem permissão para baixar livros.' },
        { status: 403 },
      ),
    };
  }

  if (!canReadLibrary(user)) {
    const unlocked = await deps.userHasProgress(user.uid, bookId);
    if (!unlocked) {
      return {
        errorResponse: NextResponse.json(
          { error: 'Livro não liberado pelo seu curso.' },
          { status: 403 },
        ),
      };
    }
  }

  const book = await deps.getBook(bookId);
  if (!book) {
    return { errorResponse: NextResponse.json({ error: 'Livro não encontrado' }, { status: 404 }) };
  }

  const hasGrant = await deps.userHasGrant(user.uid, bookId);
  const grantSet = new Set<string>(hasGrant ? [bookId] : []);
  const accessDecision = evaluateAccess(
    {
      id: bookId,
      required_roles: book.required_roles ?? [],
      age_rating: book.age_rating ?? 'L',
    },
    { uid: user.uid, role: (user.role ?? null) as Role, birthdate: user.birthdate },
    grantSet,
  );
  if (!accessDecision.allowed) {
    return {
      errorResponse: NextResponse.json(
        {
          error: 'Acesso bloqueado por classificação ou grupo.',
          reason: accessDecision.reason,
          minAge: accessDecision.minAge,
        },
        { status: 403 },
      ),
    };
  }

  const allChapters = await deps.listChapters(bookId);
  const { visible_until } = BookSpoilerEngine.compute(book, []);
  const { chapters, truncatedAt } = BookSpoilerEngine.applyCut(allChapters, visible_until);
  const visibleUntilStr = visible_until ? CanonicalRefEntity.format(visible_until) : null;

  const fetchAsset = deps.fetchAssetBuffer ?? defaultFetchAssetBuffer;
  const coverBuffer = book.cover_url ? await fetchAsset(book.cover_url) : undefined;
  const backCoverBuffer = book.back_cover_url ? await fetchAsset(book.back_cover_url) : undefined;

  return { book, chapters, truncatedAt, visibleUntilStr, coverBuffer, backCoverBuffer };
}

export async function handleLibraryEpubGet(
  req: NextRequest,
  bookId: string,
  deps: LibraryEpubDeps,
) {
  const prep = await authorizeAndPrepare(req, bookId, deps);
  if ('errorResponse' in prep) return prep.errorResponse;

  const epubBuffer = await deps.generateEpub(prep.book, prep.chapters, prep.coverBuffer);

  const headers = new Headers({
    'Content-Type': 'application/epub+zip',
    'Content-Disposition': buildAttachmentDisposition(prep.book, 'epub'),
    'Content-Length': String(epubBuffer.length),
  });
  if (prep.truncatedAt && prep.visibleUntilStr) {
    headers.set('X-Spoiler-Cut-At', prep.visibleUntilStr);
  }

  return new NextResponse(new Uint8Array(epubBuffer), { status: 200, headers });
}

async function defaultPdfLib(): ReturnType<PdfLibAdapter['create']> {
  const { PDFDocument } = await import('pdf-lib');
  const finalDoc = await PDFDocument.create();
  return {
    setTitle: (t) => finalDoc.setTitle(t),
    setAuthor: (a) => finalDoc.setAuthor(a),
    setLanguage: (l) => finalDoc.setLanguage(l),
    loadChunk: async (bytes) => {
      const src = await PDFDocument.load(bytes);
      return { pageCount: src.getPageCount(), indices: src.getPageIndices(), src } as unknown as {
        pageCount: number;
        indices: number[];
      };
    },
    copyFromChunk: async (chunkObj, indices) => {
      const src = (chunkObj as unknown as { src: Awaited<ReturnType<typeof PDFDocument.load>> })
        .src;
      const pages = await finalDoc.copyPages(src, indices);
      for (const p of pages) finalDoc.addPage(p);
    },
    getPageCount: () => finalDoc.getPageCount(),
    save: () => finalDoc.save(),
  };
}

export async function handleLibraryPdfGet(req: NextRequest, bookId: string, deps: LibraryPdfDeps) {
  const prep = await authorizeAndPrepare(req, bookId, deps);
  if ('errorResponse' in prep) return prep.errorResponse;

  const { book, chapters, truncatedAt, coverBuffer, backCoverBuffer } = prep;

  try {
    const compiler = await deps.loadPdfCompiler();
    const finalDoc = await (deps.pdfLib ? deps.pdfLib.create() : defaultPdfLib());

    finalDoc.setTitle(book.title);
    if (book.author) finalDoc.setAuthor(book.author);
    if (book.language) finalDoc.setLanguage(book.language);

    let pageOffset = 1;
    const failedChapters: { order: number; title: string; error: string }[] = [];
    const compiledChunks: Array<{
      chapter: (typeof chapters)[number];
      buffer: Buffer;
      pageCount: number;
      startPageNumber: number;
    }> = [];
    const tocEntries: Array<{ level: number; title: string; page: number }> = [];

    for (const ch of chapters) {
      try {
        const chunk = await compiler.generateWithMetadata(
          book,
          [ch],
          undefined,
          undefined,
          undefined,
          {
            skipCover: true,
            skipToc: true,
            skipBackCover: true,
            startPageNumber: pageOffset,
          },
        );
        const loaded = await finalDoc.loadChunk(new Uint8Array(chunk.buffer));
        const pageCount = loaded.pageCount;
        compiledChunks.push({
          chapter: ch,
          buffer: chunk.buffer,
          pageCount,
          startPageNumber: pageOffset,
        });
        tocEntries.push({
          level: Math.min(6, Math.max(1, ch.title_level ?? 1)),
          title: ch.title,
          page: pageOffset,
        });
        tocEntries.push(...chunk.tocEntries.filter((entry) => entry.title !== ch.title));
        pageOffset += pageCount;
      } catch (chErr) {
        const msg = chErr instanceof Error ? chErr.message : String(chErr);
        console.error(`[PDF] Falha no preflight do chapter ${ch.order} "${ch.title}":`, msg);
        failedChapters.push({ order: ch.order, title: ch.title, error: msg });
      }
    }

    for (let i = 0; i < compiledChunks.length; i++) {
      const chunk = compiledChunks[i];
      const ch = chunk.chapter;
      const isFirst = i === 0;
      const isLast = i === compiledChunks.length - 1;
      try {
        const needsRecompile = isFirst || isLast;
        const chunkBuf = needsRecompile
          ? await compiler.generate(
              book,
              [ch],
              isFirst ? coverBuffer : undefined,
              isLast ? truncatedAt : undefined,
              isLast ? backCoverBuffer : undefined,
              {
                skipCover: !isFirst,
                skipToc: !isFirst,
                skipBackCover: !isLast,
                startPageNumber: chunk.startPageNumber,
                tocEntries,
              },
            )
          : chunk.buffer;
        const loaded = await finalDoc.loadChunk(new Uint8Array(chunkBuf));
        await finalDoc.copyFromChunk(loaded, loaded.indices);
      } catch (chErr) {
        const msg = chErr instanceof Error ? chErr.message : String(chErr);
        console.error(`[PDF] Falha no merge/final do chapter ${ch.order} "${ch.title}":`, msg);
        failedChapters.push({ order: ch.order, title: ch.title, error: msg });
      }
    }

    if (finalDoc.getPageCount() === 0) {
      throw new Error(
        `Nenhum chapter compilou. Falhas: ${failedChapters.map((f) => `cap.${f.order} "${f.title}"`).join('; ')}`,
      );
    }

    const pdfBuffer = Buffer.from(await finalDoc.save());

    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Disposition': buildAttachmentDisposition(book, 'pdf'),
      'Content-Length': String(pdfBuffer.length),
    });
    if (truncatedAt) {
      headers.set('X-Spoiler-Cut-At', truncatedAt);
    }
    headers.set('X-Pdf-Engine', 'typst');
    if (failedChapters.length > 0) {
      headers.set('X-Failed-Chapters', JSON.stringify(failedChapters));
    }

    return new NextResponse(new Uint8Array(pdfBuffer), { status: 200, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[PDF export] Falha Typst', {
      bookId,
      chapterCount: chapters.length,
      totalBlocks: chapters.reduce((acc, ch) => acc + ch.blocks.length, 0),
      error: message,
      stack: err instanceof Error ? err.stack : undefined,
    });
    return NextResponse.json(
      {
        error: 'Falha ao gerar PDF.',
        details: message,
        chapterCount: chapters.length,
      },
      { status: 500 },
    );
  }
}
