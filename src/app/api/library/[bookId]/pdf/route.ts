export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

import { NextRequest } from 'next/server';
import { createDefaultLibraryDownloadDeps, handleLibraryPdfGet } from '../../libraryDownload.core';

export async function GET(req: NextRequest, { params }: { params: Promise<{ bookId: string }> }) {
  const { bookId } = await params;
  const baseDeps = await createDefaultLibraryDownloadDeps();
  return handleLibraryPdfGet(req, bookId, {
    ...baseDeps,
    loadPdfCompiler: async () =>
      (await import('@/application/library/BookPdfGeneratorTypst')).bookPdfGeneratorTypst,
  });
}
