import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import type { Book, BookChapter } from '@/domain/library/types';
import { bookEpubGenerator } from '@/application/library/BookEpubGenerator';
import {
  BookPdfGenerator,
  buildBackCoverDocument,
  buildChapterDocument,
  buildCoverDocument,
  buildSpoilerDocument,
  parseInlinePdf,
  renderBibliographyPdf,
  renderBlock,
  renderCreditsPdf,
  renderFootnotesPdf,
  renderGlossaryPdf,
  withFootnoteMarkers,
} from '@/application/library/BookPdfGenerator';
import {
  BookPdfGeneratorTypst,
  bibliographyToTypst,
  blockToTypst,
  buildTypstSource,
  collectFootnotes,
  creditsToTypst,
  escapeTypst,
  escapeTypstString,
  extractTocEntries,
  glossaryToTypst,
  imageExtensionFromBuffer,
  manualTocToTypst,
  markdownInlineToTypst,
  normalizeTypstLocale,
  plainTocTitle,
  type TypstCompilerLike,
} from '@/application/library/BookPdfGeneratorTypst';
import '@/application/library/BookPdfGeneratorTypst';
import { listLessonComponents } from '@/application/lesson/LessonComponentRegistry';

const sampleBook: Book = {
  id: 'book-1',
  title: 'Tratado de Oração [Edição #1]',
  subtitle: 'Caminho interior',
  author: 'Pe. João',
  language: 'pt-BR',
  category_ids: [],
  tags: [],
  is_published: true,
  spoiler_mode: 'open',
  required_roles: [],
  age_rating: 'L',
  created_by: 'u1',
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-02T00:00:00Z',
};

const sampleChapters: BookChapter[] = [
  {
    id: 'ch-credits',
    book_id: 'book-1',
    order: 0,
    kind: 'credits',
    title: 'Créditos',
    blocks: [],
    credits: {
      title: 'Tratado de Oração',
      subtitle: 'Subtítulo',
      authors: ['Pe. João', 'Ir. Maria'],
      translators: ['Ana'],
      illustrators: ['Lucas'],
      editors: ['Clara'],
      publisher: 'Recanto',
      city: 'São Paulo',
      edition: '2',
      year: 2025,
      isbn: '978-85-00000-00-0',
      copyright: '© 2025 Recanto',
      license: 'CC-BY-4.0',
      notes: 'Notas *especiais* de edição.',
    },
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'ch-preface',
    book_id: 'book-1',
    order: 1,
    kind: 'preface',
    title: 'Prefácio[^1]',
    subtitle: 'Boas-vindas[^2]',
    title_level: 1,
    footnotes: [
      { id: 'f1', number: 1, anchor_block_id: 'b1', content: 'Nota de **título**.' },
      { id: 'f2', number: 2, anchor_block_id: 'b1', content: 'Nota de subtítulo.' },
      { id: 'f3', number: 3, anchor_block_id: 'b1', content: 'Nota órfã final.' },
    ],
    blocks: [
      {
        id: 'b1',
        kind: 'paragraph',
        ref: '1',
        content:
          'Texto ***negrito itálico***, **negrito**, ~~riscado~~, *itálico*, _sub_, `code` e [link](https://example.com)[^1].',
      },
      {
        id: 'b2',
        kind: 'quote',
        ref: '2',
        content: 'Orai sem cessar[^2].',
      },
      {
        id: 'b3',
        kind: 'heading',
        heading_level: 2,
        content: 'Seção **Principal**[^1]',
      },
      {
        id: 'b4',
        kind: 'list',
        content: '- Primeiro item\n1. Segundo item',
      },
      {
        id: 'b5',
        kind: 'code',
        content: 'const x = 1;',
      },
      {
        id: 'b6',
        kind: 'image_ref',
        content: 'https://cdn.example.com/foto.png?v=1|Legenda A|B',
      },
      {
        id: 'b7',
        kind: 'image_ref',
        content: 'https://cdn.example.com/sem-ext|Somente legenda',
      },
    ],
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'ch-bib',
    book_id: 'book-1',
    order: 2,
    kind: 'bibliography',
    title: 'Bibliografia',
    citation_style: 'abnt',
    blocks: [],
    references: [
      {
        id: 'ref-1',
        type: 'book',
        authors: [{ given_name: 'João', surname: 'Silva' }],
        title: 'Oração Cristã',
        year: 2020,
        publisher: 'Paulinas',
        city: 'São Paulo',
      },
    ],
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'ch-gloss',
    book_id: 'book-1',
    order: 3,
    kind: 'glossary',
    title: 'Glossário',
    blocks: [],
    glossary_terms: [
      { id: 'g1', term: 'Lectio Divina', definition: 'Leitura *orante* da Escritura.' },
    ],
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
  },
];

async function createSamplePdfPage(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.addPage([419.53, 595.28]);
  return Buffer.from(await doc.save());
}

describe('BookEpubGenerator', () => {
  it('gera pacote EPUB válido com e sem capa', async () => {
    const cover = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
    const bufWithCover = await bookEpubGenerator.generate(sampleBook, sampleChapters, cover);
    const zip = await JSZip.loadAsync(bufWithCover);
    expect(await zip.file('mimetype')?.async('string')).toBe('application/epub+zip');
    expect(zip.file('META-INF/container.xml')).not.toBeNull();
    expect(zip.file('OEBPS/Images/cover.jpg')).not.toBeNull();
    expect(zip.file('OEBPS/Text/cover.xhtml')).not.toBeNull();
    expect(zip.file('OEBPS/Text/titlepage.xhtml')).not.toBeNull();
    expect(zip.file('OEBPS/Text/section-00.xhtml')).not.toBeNull();

    const bufNoCover = await bookEpubGenerator.generate(sampleBook, [sampleChapters[1]]);
    const zipNoCover = await JSZip.loadAsync(bufNoCover);
    expect(zipNoCover.file('OEBPS/Images/cover.jpg')).toBeNull();
  });
});

describe('BookPdfGenerator', () => {
  it('gera elementos PDF e combina páginas com pdf-lib via DI', async () => {
    expect(withFootnoteMarkers('Olá[^1][^9]', sampleChapters[1].footnotes)).toBe('Olá¹');
    expect(withFootnoteMarkers('Olá[^1]')).toBe('Olá');
    expect(
      parseInlinePdf('Texto [*link*](https://x.com) ***a*** **b** ~~c~~ *d* _e_ `f`'),
    ).toHaveLength(14);

    sampleChapters[1].blocks.forEach((b) => {
      expect(renderBlock(b, sampleChapters[1].footnotes)).not.toBeNull();
    });
    expect(renderBlock({ id: 'x', kind: 'image_ref', content: 'invalid' })).toBeNull();

    expect(renderBibliographyPdf(sampleChapters[2].references!, 'abnt')).toHaveLength(1);
    expect(renderGlossaryPdf(sampleChapters[3].glossary_terms!)).toHaveLength(1);
    expect(renderCreditsPdf(sampleChapters[0].credits!).length).toBeGreaterThan(5);
    expect(renderFootnotesPdf(sampleChapters[1].footnotes!)).toBeDefined();

    expect(buildCoverDocument(Buffer.from([1, 2]), 'Capa')).toBeDefined();
    expect(buildBackCoverDocument(Buffer.from([1, 2]), 'Verso')).toBeDefined();
    expect(buildSpoilerDocument('Capítulo 2')).toBeDefined();
    sampleChapters.forEach((ch) => expect(buildChapterDocument(sampleBook, ch)).toBeDefined());

    const onePagePdf = await createSamplePdfPage();
    let renderedCount = 0;
    const generator = new BookPdfGenerator({
      renderDoc: async () => {
        renderedCount += 1;
        return onePagePdf;
      },
    });

    const withCovers = await generator.generate(
      sampleBook,
      sampleChapters,
      Buffer.from([1, 2, 3]),
      'Capítulo 3',
      Buffer.from([4, 5, 6]),
    );
    const parsedWithCovers = await PDFDocument.load(new Uint8Array(withCovers));
    expect(parsedWithCovers.getPageCount() % 2).toBe(0);
    expect(renderedCount).toBe(7);

    const noCovers = await generator.generate(
      { ...sampleBook, author: undefined, language: undefined },
      [sampleChapters[1]],
    );
    const parsedNoCovers = await PDFDocument.load(new Uint8Array(noCovers));
    expect(parsedNoCovers.getPageCount() % 2).toBe(0);
  });
});

describe('BookPdfGeneratorTypst', () => {
  it('converte blocos, inline, créditos, bibliografia, glossário e detecta extensões', () => {
    expect(escapeTypst('$#@[a]=*')).toContain('\\$');
    expect(escapeTypstString('a"b\nc\td')).toBe('a\\"b\\nc\\td');
    expect(plainTocTitle('**Título** [x](https://x)[^1]')).toBe('Título x');
    expect(collectFootnotes('A[^1] B[^1] C[^99]', sampleChapters[1].footnotes)).toHaveLength(1);

    const inline = markdownInlineToTypst(
      '***bi*** **b** ~~s~~ *i* _i2_ `code` [site](https://a.b)[^1][^9]',
      sampleChapters[1].footnotes,
    );
    expect(inline).toContain('#strong[#emph[');
    expect(inline).toContain('#footnote[');
    expect(inline).toContain('#link("https://a.b")');

    for (const block of sampleChapters[1].blocks) {
      expect(blockToTypst(block, sampleChapters[1].footnotes)).toBeTruthy();
    }
    expect(bibliographyToTypst(sampleChapters[2].references!, 'abnt')).toContain('SILVA');
    expect(glossaryToTypst(sampleChapters[3].glossary_terms!)).toContain('Lectio Divina');
    expect(creditsToTypst(sampleChapters[0].credits!)).toContain('ISBN:');
    expect(manualTocToTypst([{ level: 1, title: 'Prefácio', page: 3 }])).toContain('Prefácio');

    expect(
      extractTocEntries([
        { value: { toc: true, level: 1, title: 'Cap 1', page: 3 } },
        { value: {} },
        null,
      ]),
    ).toEqual([{ level: 1, title: 'Cap 1', page: 3 }]);
    expect(normalizeTypstLocale('pt_BR')).toEqual({ lang: 'pt', region: 'BR' });
    expect(normalizeTypstLocale('invalid-lang')).toEqual({ lang: 'pt' });

    expect(
      imageExtensionFromBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe('png');
    expect(imageExtensionFromBuffer(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg');
    expect(imageExtensionFromBuffer(Buffer.from('RIFF1234WEBP'))).toBe('webp');
    expect(imageExtensionFromBuffer(Buffer.from('GIF89a'))).toBe('gif');
    expect(imageExtensionFromBuffer(Buffer.from([0, 1, 2]))).toBe('png');
  });

  it('compila fonte Typst e extrai metadata via compilerFactory DI', async () => {
    const source = buildTypstSource({
      book: sampleBook,
      chapters: sampleChapters,
      truncatedAt: 'Capítulo 3',
      tocEntries: [{ level: 1, title: 'Prefácio', page: 5 }],
    });
    expect(source).toContain('#set document');
    expect(source).toContain('Conteúdo cortado');

    const chunkSource = buildTypstSource({
      book: sampleBook,
      chapters: [sampleChapters[1]],
      skipCover: true,
      skipToc: true,
      skipBackCover: true,
      startPageNumber: 4,
    });
    expect(chunkSource).toContain('#counter(page).update(4)');

    const mappedPaths: string[] = [];
    const fakeCompiler: TypstCompilerLike = {
      mapShadow: (path) => mappedPaths.push(path),
      compile: () => ({ result: { doc: true } }),
      pdf: () => new Uint8Array([37, 80, 68, 70]),
      query: () => [{ value: { toc: true, level: 1, title: 'Prefácio', page: 5 } }],
    };

    const typst = new BookPdfGeneratorTypst(async () => fakeCompiler);
    const out = await typst.generate(
      sampleBook,
      sampleChapters,
      Buffer.from([0xff, 0xd8, 0xff, 0x00]),
      'Cap 2',
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    );
    expect(out.toString('ascii')).toBe('%PDF');
    expect(mappedPaths).toHaveLength(2);

    const failingCompiler: TypstCompilerLike = {
      mapShadow: () => undefined,
      compile: () => ({ takeDiagnostics: () => 'diag', result: undefined }),
      fetchDiagnostics: (d) => [String(d)],
      pdf: () => new Uint8Array(),
      query: () => [],
    };
    const origError = console.error;
    console.error = () => undefined;
    try {
      await expect(
        typst.generateWithMetadata(sampleBook, sampleChapters, undefined, undefined, undefined, {
          compilerFactory: async () => failingCompiler,
        }),
      ).rejects.toThrow('Typst compile error');
    } finally {
      console.error = origError;
    }
  });
});

describe('registerAllLessonPlugins', () => {
  it('registra todos os plugins no registry e é idempotente', async () => {
    if (typeof globalThis.Headers !== 'function') {
      globalThis.Headers = class {} as unknown as typeof Headers;
    }
    if (typeof globalThis.Request !== 'function') {
      globalThis.Request = class {} as unknown as typeof Request;
    }
    if (typeof globalThis.Response !== 'function') {
      globalThis.Response = class {} as unknown as typeof Response;
    }
    if (typeof globalThis.fetch !== 'function') {
      globalThis.fetch = async () => ({ ok: true, json: async () => ({}) }) as Response;
    }
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||= 'test-firebase-api-key';
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||= 'test.firebaseapp.com';
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||= 'test-project';
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||= 'test.appspot.com';
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ||= '1234567890';
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||= '1:1234567890:web:test';
    const { registerAllLessonPlugins } = await import('@/application/lesson/registerAllPlugins');
    registerAllLessonPlugins();
    registerAllLessonPlugins();
    const types = listLessonComponents().map((c) => c.kind);
    expect(types.length).toBeGreaterThanOrEqual(12);
    expect(types).toEqual(expect.arrayContaining(['video', 'reflection', 'quiz', 'flashcards']));
  });
});
