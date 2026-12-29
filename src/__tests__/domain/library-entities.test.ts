import { BlockMarkdownEntity } from '@/domain/library/entities/BlockMarkdown';
import {
  BACK_MATTER_KINDS,
  BODY_MATTER_KINDS,
  BookEntity,
  FRONT_MATTER_KINDS,
} from '@/domain/library/entities/Book';
import { BookExportEntity } from '@/domain/library/entities/BookExport';
import {
  bookAuthorSchema,
  migrateAuthorString,
  validateBookReference,
} from '@/domain/library/entities/bookReferenceSchema';
import { CanonicalRefEntity } from '@/domain/library/entities/CanonicalRef';
import { CitationFormatter } from '@/domain/library/entities/CitationFormatter';
import type { Book, BookChapter, BookReference } from '@/domain/library/types';

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 'b1',
    title: 'Caminho da Misericórdia',
    author: 'Pe. João',
    category_ids: [],
    tags: [],
    spoiler_mode: 'open',
    required_roles: [],
    age_rating: 'L',
    is_published: true,
    created_by: 'u1',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function makeChapter(overrides: Partial<BookChapter> = {}): BookChapter {
  return {
    id: 'ch1',
    book_id: 'b1',
    title: 'Capítulo 1',
    order: 1,
    kind: 'chapter',
    blocks: [
      { id: 'b1', kind: 'heading', heading_level: 2, content: 'Abertura' },
      { id: 'b2', kind: 'paragraph', content: 'Primeiro parágrafo[^5].' },
      { id: 'b3', kind: 'quote', content: 'Citação[^2].' },
    ],
    footnotes: [
      { id: 'fn2', anchor_block_id: 'b3', number: 2, content: 'Segunda nota' },
      { id: 'fn5', anchor_block_id: 'b2', number: 5, content: 'Primeira nota' },
      { id: 'fn9', anchor_block_id: 'b1', number: 9, content: 'Nota órfã' },
    ],
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('domain/library/CanonicalRefEntity', () => {
  it('parses, tries, formats, compares, checks range, finds max, and numbers blocks', () => {
    expect(CanonicalRefEntity.parse('2:5')).toEqual({ chapter: 2, paragraph: 5 });
    expect(CanonicalRefEntity.parse(' 3 ')).toEqual({ chapter: 3, paragraph: undefined });
    expect(() => CanonicalRefEntity.parse('0:1')).toThrow('Capítulo deve ser >= 1.');
    expect(() => CanonicalRefEntity.parse('1:0')).toThrow('Parágrafo deve ser >= 1.');
    expect(() => CanonicalRefEntity.parse('abc')).toThrow('Referência canônica inválida');

    expect(CanonicalRefEntity.tryParse(null)).toBeNull();
    expect(CanonicalRefEntity.tryParse('bad')).toBeNull();
    expect(CanonicalRefEntity.tryParse('1:2')).toEqual({ chapter: 1, paragraph: 2 });

    expect(CanonicalRefEntity.format({ chapter: 1 })).toBe('1');
    expect(CanonicalRefEntity.format({ chapter: 1, paragraph: 7 })).toBe('1:7');

    expect(CanonicalRefEntity.compare({ chapter: 1 }, { chapter: 1, paragraph: 1 })).toBeLessThan(
      0,
    );
    expect(
      CanonicalRefEntity.compare({ chapter: 2, paragraph: 1 }, { chapter: 1, paragraph: 9 }),
    ).toBeGreaterThan(0);
    expect(
      CanonicalRefEntity.isWithinRange(
        { chapter: 1, paragraph: 3 },
        { chapter: 1, paragraph: 2 },
        { chapter: 2, paragraph: 1 },
      ),
    ).toBe(true);
    expect(
      CanonicalRefEntity.isWithinRange(
        { chapter: 1, paragraph: 1 },
        { chapter: 1, paragraph: 2 },
        null,
      ),
    ).toBe(false);

    expect(CanonicalRefEntity.max([])).toBeNull();
    expect(
      CanonicalRefEntity.max([
        { chapter: 1, paragraph: 9 },
        { chapter: 2, paragraph: 1 },
      ]),
    ).toEqual({
      chapter: 2,
      paragraph: 1,
    });

    const numbered = CanonicalRefEntity.numberBlocks(2, [
      { kind: 'heading', ref: 'stale' },
      { kind: 'paragraph' },
      { kind: 'quote' },
    ]);
    expect(numbered.map((b) => b.ref)).toEqual([undefined, '2:1', '2:2']);
  });
});

describe('domain/library/BlockMarkdownEntity', () => {
  it('parses headings, images, blockquotes, lists, code fences, and paragraphs and round-trips to markdown', () => {
    const md = [
      '# Título Principal',
      '',
      'Um parágrafo simples.',
      '',
      '> Linha citada 1',
      '> Linha citada 2',
      '',
      '- Item 1',
      '- Item 2',
      '',
      '```',
      'const x = 1;',
      '```',
      '',
      '![Legenda](https://img.example.com/a.png)',
    ].join('\n');

    const blocks = BlockMarkdownEntity.parse(md);
    expect(blocks.map((b) => b.kind)).toEqual([
      'heading',
      'paragraph',
      'quote',
      'list',
      'code',
      'image_ref',
    ]);
    expect(blocks[0]).toMatchObject({ heading_level: 1, content: 'Título Principal' });
    expect(blocks[5]).toMatchObject({ content: 'https://img.example.com/a.png|Legenda' });

    const serialized = BlockMarkdownEntity.stringify(blocks);
    expect(serialized).toContain('# Título Principal');
    expect(serialized).toContain('> Linha citada 1\n> Linha citada 2');
    expect(serialized).toContain('```\nconst x = 1;\n```');
    expect(serialized).toContain('![Legenda](https://img.example.com/a.png)');
  });
});

describe('domain/library/BookEntity', () => {
  it('validates books and chapters, classifies section kinds, and numbers/sorts/slices chapters', () => {
    expect(BookEntity.validate(makeBook())).toEqual([]);
    expect(
      BookEntity.validate(
        makeBook({
          title: ' ',
          year: 10000,
          isbn: 'invalid',
          spoiler_mode: 'invalid' as Book['spoiler_mode'],
        }),
      ),
    ).toHaveLength(4);

    expect(BookEntity.validateChapter(makeChapter())).toEqual([]);
    expect(
      BookEntity.validateChapter(
        makeChapter({ title: '', order: 0, blocks: null as unknown as BookChapter['blocks'] }),
      ),
    ).toHaveLength(3);

    expect(FRONT_MATTER_KINDS.has('preface')).toBe(true);
    expect(BODY_MATTER_KINDS.has('chapter')).toBe(true);
    expect(BACK_MATTER_KINDS.has('bibliography')).toBe(true);
    expect(BookEntity.allowsMultiple('chapter')).toBe(true);
    expect(BookEntity.allowsMultiple('preface')).toBe(false);
    expect(BookEntity.hasChapterNumber('chapter')).toBe(true);
    expect(BookEntity.hasChapterNumber('preface')).toBe(false);

    const numberedBody = BookEntity.numberChapter(makeChapter(), 1);
    expect(numberedBody.blocks.map((b) => b.ref)).toEqual([undefined, '1:1', '1:2']);
    expect(numberedBody.blocks[1].content).toBe('Primeiro parágrafo[^1].');
    expect(numberedBody.blocks[2].content).toBe('Citação[^2].');
    expect(numberedBody.footnotes?.map((f) => f.number)).toEqual([1, 2, 3]);

    const numberedPreface = BookEntity.numberChapter(
      makeChapter({
        kind: 'preface',
        blocks: [{ id: 'p1', kind: 'paragraph', ref: '1:1', content: 'Oi' }],
      }),
    );
    expect(numberedPreface.blocks[0].ref).toBeUndefined();

    const chBack = makeChapter({ id: 'bib', kind: 'bibliography', order: 5 });
    const chFront = makeChapter({ id: 'pref1', kind: 'preface', order: 3 });
    const chFrontDup = makeChapter({ id: 'pref2', kind: 'preface', order: 4 });
    const chBody = makeChapter({ id: 'c1', kind: 'chapter', order: 2 });
    const sorted = BookEntity.sortChapters([chBack, chFront, chBody]);
    expect(sorted.map((c) => c.id)).toEqual(['pref1', 'c1', 'bib']);

    const issues = BookEntity.auditChapters([chBack, chFront, chFrontDup, chBody]);
    expect(issues.some((i) => i.reason.includes('order desatualizado'))).toBe(true);
    expect(issues.some((i) => i.reason.includes('preface aparece 2×'))).toBe(true);
    expect(issues.some((i) => i.reason.includes('footnotes renumeradas'))).toBe(true);

    expect(BookEntity.countNumberedBlocks([numberedBody])).toBe(2);
    const sliced = BookEntity.sliceByRange([numberedBody], '1:1', '1:1');
    expect(sliced.map((b) => b.id)).toEqual(['b1', 'b2']);
  });
});

describe('domain/library/CitationFormatter & bookReferenceSchema & BookExportEntity', () => {
  const sampleRef: BookReference = {
    id: 'ref1',
    type: 'book',
    authors: [{ surname: 'Silva', given_name: 'João Paulo' }],
    title: 'O Amor Misericordioso',
    subtitle: 'Introdução',
    publisher: 'Edições Recanto',
    city: 'Sumaré',
    year: 2025,
    edition: 2,
    isbn: '978-85-00000-00-0',
  };

  it('validates references and migrates legacy author strings', () => {
    expect(bookAuthorSchema.safeParse({ surname: 'Silva' }).success).toBe(true);
    expect(validateBookReference(sampleRef)).toEqual({});
    const invalidErrors = validateBookReference({
      ...sampleRef,
      authors: [],
      title: '',
      doi: 'bad-doi',
      url: 'not-url',
    });
    expect(Object.keys(invalidErrors).length).toBeGreaterThanOrEqual(3);

    expect(migrateAuthorString('')).toEqual({ surname: '', given_name: '' });
    expect(migrateAuthorString('SILVA, Maria')).toEqual({ surname: 'SILVA', given_name: 'Maria' });
    expect(migrateAuthorString('Maria da Silva')).toEqual({
      surname: 'Silva',
      given_name: 'Maria da',
    });
    expect(migrateAuthorString('Aristóteles')).toEqual({ surname: 'Aristóteles', given_name: '' });
  });

  it('formats ABNT, APA, Chicago, and in-text citations across reference types', () => {
    expect(CitationFormatter.format(sampleRef, 'abnt')).toContain('SILVA, João Paulo');
    expect(CitationFormatter.format(sampleRef, 'apa')).toContain('Silva, J. P. (2025)');
    expect(CitationFormatter.format(sampleRef, 'chicago')).toContain('João Paulo Silva. 2025.');
    expect(CitationFormatter.inTextAbnt(sampleRef)).toBe('(SILVA, 2025)');
    expect(CitationFormatter.inTextApa(sampleRef)).toBe('(Silva, 2025)');

    const article: BookReference = {
      id: 'ref2',
      type: 'article',
      authors: [
        { surname: 'A', given_name: 'B' },
        { surname: 'C', given_name: 'D' },
        { surname: 'E', given_name: 'F' },
        { surname: 'G', given_name: 'H' },
      ],
      title: 'Artigo',
      journal: 'Revista',
      volume: '10',
      issue: '2',
      pages: '10-20',
      doi: '10.1234/abc',
      year: 2024,
    };
    expect(CitationFormatter.format(article, 'abnt')).toContain('et al.');
    expect(CitationFormatter.format(article, 'apa')).toContain('DOI'.toLowerCase());
    expect(CitationFormatter.format(article, 'chicago')).toContain('no. 2: 10-20');

    const site: BookReference = {
      id: 'ref3',
      type: 'website',
      authors: [{ surname: 'Recanto', given_name: '' }],
      title: 'Portal',
      url: 'https://recanto.org',
      access_date: '2026-01-01',
    };
    expect(CitationFormatter.format(site, 'abnt')).toContain('Disponível em:');
    expect(CitationFormatter.format(site, 'apa')).toContain('Retrieved 2026-01-01');
    expect(CitationFormatter.format(site, 'chicago')).toContain('Accessed 2026-01-01');

    const chapterRef: BookReference = {
      id: 'ref4',
      type: 'chapter_in_book',
      authors: [
        { surname: 'Uno', given_name: 'Ana' },
        { surname: 'Due', given_name: 'Bia' },
        { surname: 'Tre', given_name: 'Caio' },
      ],
      title: 'Capítulo',
      subtitle: 'Sub',
      journal: 'Coletânea',
      pages: '12-30',
      publisher: 'Editora',
      year: 2023,
    };
    expect(CitationFormatter.format(chapterRef, 'abnt')).toContain('In: **Coletânea**');
    expect(CitationFormatter.format(chapterRef, 'apa')).toContain('In Coletânea (Ed.)');
    expect(CitationFormatter.format(chapterRef, 'chicago')).toContain('"Capítulo: Sub"');

    const thesisRef: BookReference = {
      id: 'ref5',
      type: 'thesis',
      authors: Array.from({ length: 8 }, (_, i) => ({
        surname: `Auth${i}`,
        given_name: `First${i}`,
      })),
      title: 'Tese',
      institution: 'PUC',
      pages: '120',
      city: 'Campinas',
      year: 2022,
    };
    expect(CitationFormatter.format(thesisRef, 'abnt')).toContain('Dissertação — PUC');
    expect(CitationFormatter.format(thesisRef, 'apa')).toContain('. . .');
    expect(CitationFormatter.format(thesisRef, 'apa')).toContain('[Dissertação de Mestrado, PUC]');
    expect(CitationFormatter.format(thesisRef, 'chicago')).toContain('*Tese*');
    expect(CitationFormatter.abntAuthorString('SILVA, Maria')).toBe('SILVA, Maria');
    expect(CitationFormatter.apaAuthorString('João Paulo Silva')).toBe('Silva, J. P.');
    expect(CitationFormatter.chicagoAuthorString('Aristóteles')).toBe('Aristóteles');
  });

  it('builds valid XHTML, cover, title page, TOC, NCX, OPF, CSS, and slug for EPUB export', () => {
    const book = makeBook({ subtitle: 'Subtítulo', edition: '1ª', year: 2026, isbn: '1234567890' });
    const bodyCh = BookEntity.numberChapter(
      makeChapter({
        blocks: [
          { id: 'b1', kind: 'heading', heading_level: 2, content: 'Abertura' },
          {
            id: 'b2',
            kind: 'paragraph',
            content: 'Primeiro **negrito** e [link](https://recanto.org)[^5].',
          },
          { id: 'b3', kind: 'quote', content: 'Citação _itálica_ e `codigo`[^2].' },
          { id: 'b4', kind: 'list', content: '1. Um\n2. Dois' },
          { id: 'b5', kind: 'list', content: '- A\n- B' },
          { id: 'b6', kind: 'code', content: 'console.log("<hi>")' },
          { id: 'b7', kind: 'image_ref', content: 'https://img.example.com/a.jpg|Legenda' },
        ],
      }),
      1,
    );
    const bibCh = makeChapter({
      id: 'bib',
      kind: 'bibliography',
      order: 2,
      title: 'Referências',
      references: [sampleRef],
    });
    const glossaryCh = makeChapter({
      id: 'glo',
      kind: 'glossary',
      order: 3,
      title: 'Glossário',
      glossary_terms: [{ id: 'g1', term: 'Ágape', definition: '**Amor** divino' }],
    });
    const creditsCh = makeChapter({
      id: 'cred',
      kind: 'credits',
      order: 0,
      title: 'Créditos',
      credits: {
        title: 'Título',
        subtitle: 'Sub',
        authors: ['Autor Um', 'Autor Dois'],
        translators: ['Tradutor'],
        illustrators: ['Ilustrador'],
        editors: ['Editor'],
        publisher: 'Recanto',
        city: 'Sumaré',
        edition: '2ª',
        year: 2026,
        isbn: '978-00-000',
        copyright: '© 2026',
        license: 'CC-BY',
        notes: 'Notas *finais*',
      },
    });

    const bodyXhtml = BookExportEntity.buildChapterXhtml(bodyCh, book.title);
    expect(bodyXhtml).toContain('epub:type="footnote"');
    expect(bodyXhtml).toContain('class="ref"');
    expect(bodyXhtml).toContain('<ol id="b_b4">');
    expect(bodyXhtml).toContain('<ul id="b_b5">');
    expect(bodyXhtml).toContain('<pre id="b_b6">');
    expect(bodyXhtml).toContain('<figcaption>Legenda</figcaption>');
    expect(BookExportEntity.buildChapterXhtml(bibCh, book.title)).toContain('class="bibliography"');
    expect(BookExportEntity.buildChapterXhtml(glossaryCh, book.title)).toContain('Ágape');
    const creditsXhtml = BookExportEntity.buildChapterXhtml(creditsCh, book.title);
    expect(creditsXhtml).toContain('Autores:');
    expect(creditsXhtml).toContain('CC-BY');

    expect(BookExportEntity.buildCoverXhtml(book)).toContain('class="no-cover"');
    expect(BookExportEntity.buildCoverXhtml({ ...book, cover_url: 'https://x/c.jpg' })).toContain(
      'Images/cover.jpg',
    );
    expect(BookExportEntity.buildTitlePageXhtml(book)).toContain('Subtítulo');
    expect(BookExportEntity.buildTocXhtml(book, [bodyCh, creditsCh])).toContain(
      'Text/section-01.xhtml',
    );
    expect(BookExportEntity.buildTocNcx(book, [bodyCh], 'uuid-1')).toContain('dtb:uid');
    expect(BookExportEntity.buildContentOpf(book, [bodyCh], 'uuid-1', true)).toContain(
      'cover-image',
    );
    expect(BookExportEntity.buildEpubCss()).toContain('body.sepia');
    expect(BookExportEntity.bookSlug(book)).toBe('caminho-da-miseric-rdia');
    expect(BookExportEntity.bookSlug({ ...book, title: '!!!' })).toBe('b1');
  });
});
