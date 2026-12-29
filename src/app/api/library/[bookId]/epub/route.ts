export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { bookEpubGenerator } from '@/application/library/BookEpubGenerator';
import { createDefaultLibraryDownloadDeps, handleLibraryEpubGet } from '../../libraryDownload.core';

export async function GET(req: NextRequest, { params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  const baseDeps = await createDefaultLibraryDownloadDeps();
  return handleLibraryEpubGet(req, bookId, {
    ...baseDeps,
    generateEpub: (book, chapters, coverBuffer) =>
      bookEpubGenerator.generate(book, chapters, coverBuffer),
  });
}
