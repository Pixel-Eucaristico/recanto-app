import type React from 'react';
import type { Book, BookChapter } from '@/domain/library/types';
import {
  generateBookPdfCore,
  type BookPdfGeneratorDeps,
  type PdfPrimitives,
} from './BookPdfGenerator.core';

async function loadReactPdfRuntime() {
  const mod = await import('@react-pdf/renderer');
  const primitives: PdfPrimitives = {
    Document: mod.Document,
    Page: mod.Page,
    Text: mod.Text,
    View: mod.View,
    Image: mod.Image,
    Link: mod.Link,
    StyleSheet: {
      create: <T extends Record<string, object>>(styles: T) =>
        mod.StyleSheet.create(
          styles as Parameters<typeof mod.StyleSheet.create>[0],
        ) as unknown as T,
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderDoc = async (doc: React.ReactElement<any>): Promise<Buffer> => {
    if (typeof window !== 'undefined') {
      const blob = await mod.pdf(doc).toBlob();
      const arrayBuffer = await blob.arrayBuffer();
      return new Uint8Array(arrayBuffer) as unknown as Buffer;
    }
    return mod.renderToBuffer(doc);
  };
  return { primitives, renderDoc };
}

export class BookPdfGenerator {
  constructor(private readonly deps: BookPdfGeneratorDeps = {}) {}

  async generate(
    book: Book,
    chapters: BookChapter[],
    coverImageBuffer?: Buffer,
    truncatedAt?: string,
    backCoverImageBuffer?: Buffer,
    depsOverride?: BookPdfGeneratorDeps,
  ): Promise<Buffer> {
    const customRenderDoc = depsOverride?.renderDoc ?? this.deps.renderDoc;
    const customPrimitives = depsOverride?.primitives ?? this.deps.primitives;

    if (customRenderDoc) {
      return generateBookPdfCore(
        { book, chapters, coverImageBuffer, truncatedAt, backCoverImageBuffer },
        { renderDoc: customRenderDoc, primitives: customPrimitives },
      );
    }

    const runtime = await loadReactPdfRuntime();
    return generateBookPdfCore(
      { book, chapters, coverImageBuffer, truncatedAt, backCoverImageBuffer },
      { renderDoc: runtime.renderDoc, primitives: customPrimitives ?? runtime.primitives },
    );
  }
}

export const bookPdfGenerator = new BookPdfGenerator();
export * from './BookPdfGenerator.core';
