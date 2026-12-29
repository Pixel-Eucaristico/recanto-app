import React from 'react';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { BookEpubImporter } from '@/application/library/BookEpubImporter';
import { adminGetBook, adminListChapters } from '@/application/library/BookAdminLoader';
import { BookPdfGenerator } from '@/application/library/BookPdfGenerator';
import {
  BookPdfGeneratorTypst,
  type TypstCompilerLike,
} from '@/application/library/BookPdfGeneratorTypst';
import { StudentWritingsService } from '@/application/formation/StudentWritingsService.core';
import { StudentActivityService } from '@/application/formation/StudentActivityService.core';
import { TrackEnrollmentService } from '@/application/enrollment/TrackEnrollmentService.core';
import { PrayerService } from '@/application/prayer/PrayerService.core';
import { ProgressService } from '@/application/formation/ProgressService.core';
import { MediaService, kindFromMime } from '@/application/media/MediaService.core';
import { ReflectionService } from '@/application/spiritual-notebook/ReflectionService.core';
import type { Book, BookChapter } from '@/domain/library/types';
import type { FormationTrack } from '@/domain/formation/types';

async function buildSampleEpubBuffer(
  options: {
    includeBackCover?: boolean;
    includeCredits?: boolean;
    includeEmptySection?: boolean;
    includeMissingSpineFile?: boolean;
  } = {},
): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  );

  const manifestExtra = options.includeBackCover
    ? `<item id="backcover-img" href="images/backcover.png" media-type="image/png" properties="cover-image"/>`
    : '';
  const creditsItem = options.includeCredits
    ? `<item id="credits" href="text/credits.xhtml" media-type="application/xhtml+xml"/>`
    : '';
  const creditsSpine = options.includeCredits ? `<itemref idref="credits"/>` : '';
  const emptyItem = options.includeEmptySection
    ? `<item id="empty" href="text/empty.xhtml" media-type="application/xhtml+xml"/>`
    : '';
  const emptySpine = options.includeEmptySection ? `<itemref idref="empty"/>` : '';
  const missItem = options.includeMissingSpineFile
    ? `<item id="missing" href="text/missing.xhtml" media-type="application/xhtml+xml"/>`
    : '';
  const missSpine = options.includeMissingSpineFile ? `<itemref idref="missing"/>` : '';

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>Caminho de Amor</dc:title>
    <dc:creator>Pe. João</dc:creator>
    <dc:language>pt-BR</dc:language>
    <dc:description>Livro espiritual</dc:description>
    <dc:identifier>9788512345678</dc:identifier>
    <dc:date>2025-03-01</dc:date>
    <meta name="cover" content="cover-img"/>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="cover-img" href="images/cover.png" media-type="image/png"/>
    ${manifestExtra}
    ${creditsItem}
    ${emptyItem}
    ${missItem}
    <item id="ch1" href="text/ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch2" href="text/ch2.xhtml" media-type="application/xhtml+xml"/>
  </manifest>
  <spine>
    ${creditsSpine}
    ${emptySpine}
    ${missSpine}
    <itemref idref="ch1"/>
    <itemref idref="ch2"/>
  </spine>
</package>`,
  );

  zip.file(
    'OEBPS/nav.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
  <body>
    <nav epub:type="toc">
      <ol>
        <li><a href="text/ch1.xhtml">Prólogo de Luz</a></li>
        <li><a href="text/ch2.xhtml">Capítulo 1: A Graça</a></li>
      </ol>
    </nav>
  </body>
</html>`,
  );

  // Valid PNG header bytes
  zip.file(
    'OEBPS/images/cover.png',
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]),
  );
  if (options.includeBackCover) {
    zip.file(
      'OEBPS/images/backcover.png',
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 4, 5, 6]),
    );
  }
  if (options.includeCredits) {
    zip.file(
      'OEBPS/text/credits.xhtml',
      `<html xmlns="http://www.w3.org/1999/xhtml"><body><p>ISBN 9788512345678</p><p>Copyright © 2025 Editora Recanto</p><p>Tradução: Maria</p></body></html>`,
    );
  }
  if (options.includeEmptySection) {
    zip.file(
      'OEBPS/text/empty.xhtml',
      `<html xmlns="http://www.w3.org/1999/xhtml"><body><div></div></body></html>`,
    );
  }

  zip.file(
    'OEBPS/text/ch1.xhtml',
    `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
      <body>
        <h1>Prólogo de Luz</h1>
        <p>Texto inicial com <strong>negrito</strong>, <em>itálico</em> e nota<a epub:type="noteref" href="#fn1">1</a>.</p>
        <blockquote><p>Citação orante.<cite>Santo Agostinho</cite></p></blockquote>
        <ul><li>Item A</li><li>Item B</li></ul>
        <aside id="fn1" epub:type="footnote"><p>Nota explicativa de rodapé.</p></aside>
      </body>
    </html>`,
  );

  zip.file(
    'OEBPS/text/ch2.xhtml',
    `<html xmlns="http://www.w3.org/1999/xhtml">
      <body>
        <h1>Capítulo 1: A Graça</h1>
        <h2>Subtítulo</h2>
        <p>Verso primeiro<br/>Verso segundo</p>
        <p>Outro parágrafo simples.</p>
      </body>
    </html>`,
  );

  return zip.generateAsync({ type: 'arraybuffer' });
}

describe('Wave 8 — Application Layer Coverage', () => {
  it('BookEpubImporter importa EPUB completo, avisos, maxChapters e valida erros', async () => {
    const ab = await buildSampleEpubBuffer({
      includeBackCover: true,
      includeCredits: true,
      includeEmptySection: true,
      includeMissingSpineFile: true,
    });
    const epubFile = {
      name: 'caminho.epub',
      arrayBuffer: async () => ab,
    } as unknown as File;

    const importer = new BookEpubImporter();
    const draft = await importer.parse(epubFile);
    expect(draft.title).toBe('Caminho de Amor');
    expect(draft.isbn).toBe('9788512345678');
    expect(draft.year).toBe(2025);
    expect(draft.coverImage).toBeTruthy();
    expect(draft.backCoverImage).toBeTruthy();
    expect(draft.chapters.length).toBeGreaterThanOrEqual(2);
    expect(draft.warnings.length).toBeGreaterThanOrEqual(2);

    const truncated = await importer.parse(epubFile, { maxChapters: 1 });
    expect(truncated.warnings.some((w) => w.includes('primeiros 1'))).toBe(true);

    const badZip = new JSZip();
    const badAb = await badZip.generateAsync({ type: 'arraybuffer' });
    const badFile = {
      name: 'broken.epub',
      arrayBuffer: async () => badAb,
    } as unknown as File;
    await expect(importer.parse(badFile)).rejects.toThrow(/container\.xml/i);
  });

  it('BookAdminLoader, BookPdfGenerator e BookPdfGeneratorTypst cobrem carregamento e PDFs', async () => {
    const sampleBook: Book = {
      id: 'b1',
      title: 'Filoteia',
      subtitle: 'Vida Devota',
      author: 'São Francisco de Sales',
      language: 'pt',
      description: 'Clássico espiritual',
      category_ids: [],
      tags: ['oração'],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u1',
      created_at: '',
    };
    const sampleChapters: BookChapter[] = [
      {
        id: 'ch1',
        book_id: 'b1',
        title: 'Capítulo 1',
        subtitle: 'Introdução',
        kind: 'chapter',
        order: 1,
        footnotes: [{ id: 'fn1', number: 1, anchor_block_id: 'b2', content: 'Nota teológica.' }],
        blocks: [
          { id: 'b1', kind: 'heading', heading_level: 2, content: 'Seção 1' },
          { id: 'b2', kind: 'paragraph', ref: '1:1', content: 'Texto **forte** e _suave_ [^1].' },
          { id: 'b3', kind: 'quote', ref: '1:2', content: 'Deus é amor.' },
          { id: 'b4', kind: 'list', content: '- Primeiro\n- Segundo' },
          { id: 'b5', kind: 'code', content: 'const paz = true;' },
          { id: 'b6', kind: 'image_ref', content: 'https://example.com/img.png|Legenda' },
        ],
        created_at: '',
      },
      {
        id: 'ch2',
        book_id: 'b1',
        title: 'Créditos',
        kind: 'credits',
        order: 2,
        credits: {
          title: 'Filoteia',
          authors: ['São Francisco'],
          translators: ['Padre A'],
          year: 2025,
          isbn: '978',
        },
        blocks: [],
        created_at: '',
      },
    ];

    const loaderDb = {
      getBookDoc: async (id: string) =>
        id === 'b1'
          ? { exists: true, id: 'b1', data: () => sampleBook }
          : { exists: false, id, data: () => undefined },
      queryChaptersByBook: async () => [{ id: 'ch1', data: () => sampleChapters[0] }],
    };
    expect((await adminGetBook('b1', loaderDb))?.title).toBe('Filoteia');
    expect(await adminGetBook('missing', loaderDb)).toBeNull();
    expect(await adminListChapters('b1', loaderDb)).toHaveLength(1);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const pdfGen = new BookPdfGenerator({
      renderDoc: async () => {
        const doc = await PDFDocument.create();
        doc.addPage();
        return Buffer.from(await doc.save());
      },
    });
    const reactPdfBuf = await pdfGen.generate(
      sampleBook,
      sampleChapters,
      pngHeader,
      'Capítulo 2',
      pngHeader,
    );
    const mergedDoc = await PDFDocument.load(new Uint8Array(reactPdfBuf));
    expect(mergedDoc.getPageCount()).toBeGreaterThanOrEqual(2);

    const typstShadows: string[] = [];
    let shouldFailCompile = false;
    const fakeCompiler: TypstCompilerLike = {
      mapShadow: (p) => typstShadows.push(p),
      compile: () =>
        shouldFailCompile
          ? { result: undefined, takeDiagnostics: () => ['err'] }
          : { result: { compiled: true } },
      fetchDiagnostics: (d) => d,
      pdf: () => new Uint8Array(Buffer.from('TYPST_PDF_OK')),
      query: () => [{ value: { toc: true, level: 1, title: 'Capítulo 1', page: 3 } }],
    };
    const typstGen = new BookPdfGeneratorTypst(async () => fakeCompiler);
    const typstBuf = await typstGen.generate(
      sampleBook,
      sampleChapters,
      pngHeader,
      'Cap 1',
      pngHeader,
      { skipCover: false, skipToc: false, skipBackCover: false, startPageNumber: 1 },
    );
    expect(typstBuf.toString()).toBe('TYPST_PDF_OK');
    expect(typstShadows.length).toBe(2);

    shouldFailCompile = true;
    await expect(typstGen.generate(sampleBook, sampleChapters)).rejects.toThrow(
      /Typst compile error/,
    );
  });

  it('StudentWritingsService, StudentActivityService, TrackEnrollment, Prayer, Progress, Media e Reflection cobrem edge cases', async () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Discipulado',
      description: '',
      type: 'formation',
      required_roles: [],
      module_ids: [],
      age_rating: 'L',
      is_published: true,
      order: 0,
      created_at: '',
    };

    const writingsSvc = new StudentWritingsService({
      formatorService: { getMyTracks: async () => [track] },
      reflectionRepository: {
        findByUser: async () => {
          throw new Error('perm');
        },
        findByTracks: async () => [],
        findByTracksAndStatus: async () => [],
      },
      communityPostRepository: {
        findByUser: async () => [],
        findByIds: async () => [],
        findByTrackIds: async () => [],
      },
      communityReplyRepository: { findByUser: async () => [] },
      contentVersionService: { listByUser: async () => [], listByTarget: async () => [] },
      userService: { get: async () => null },
    });
    const wRes = await writingsSvc.listForStudent({
      viewerId: 'f1',
      isAdmin: false,
      studentId: 's1',
    });
    expect(wRes.warnings.some((w) => w.includes('reflexões'))).toBe(true);

    const wScope = await writingsSvc.listForScope({
      viewerId: 'f1',
      isAdmin: true,
      filter: { trackIds: ['nonexistent'] },
    });
    expect(wScope.writings).toEqual([]);

    const actSvc = new StudentActivityService({
      formatorService: { getMyTracks: async () => [track] },
      progressRepository: {
        findByUser: async () => [
          {
            id: 'p1',
            user_id: 's1',
            lesson_id: 'l1',
            module_id: 'm1',
            track_id: 't1',
            status: 'in_progress',
            video_watch_seconds: 10,
            video_watch_percent: 50,
            video_last_position_seconds: 10,
            reflection_submitted: false,
            quiz_passed: false,
            forum_post_made: false,
            created_at: '',
            updated_at: '',
          },
        ],
      },
      lessonRepository: {
        findByIds: async () => [
          {
            id: 'l1',
            module_id: 'm1',
            title: 'Aula 1',
            description: '',
            order: 0,
            video_url: '',
            video_duration_seconds: 0,
            min_watch_percent: 0,
            unlock_after_hours: 0,
            requires_reflection: false,
            requires_quiz: false,
            requires_forum_post: false,
            material_ids: [],
            highlight_quotes: [],
            created_at: '',
          },
        ],
      },
      attemptRepository: { findByUser: async () => [] },
      crosswordResultRepository: { findByUser: async () => [] },
      wordSearchResultRepository: { findByUser: async () => [] },
      flashcardReviewRepository: { findByUser: async () => [] },
      caseRunRepository: { findByUser: async () => [] },
      videoWatchSessionRepository: { findByUser: async () => [] },
      habitLogRepository: { findByUser: async () => [] },
      habitRepository: { listAll: async () => [] },
      reflectionRepository: {
        findByUser: async () => {
          throw new Error('denied');
        },
      },
      communityPostRepository: { findByUser: async () => [], findByIds: async () => [] },
      communityReplyRepository: { findByUser: async () => [] },
    });
    const actRes = await actSvc.listForStudent({
      viewerId: 'f1',
      isAdmin: true,
      studentId: 's1',
    });
    expect(actRes.warnings.some((w) => w.includes('reflexões'))).toBe(true);

    const enrollment = new TrackEnrollmentService({
      enrollments: {
        findByUserAndTrack: async () => null,
        findPendingByTracks: async () => [],
        create: async (d) => ({ id: 'en-1', ...d }),
        update: async () => null,
      },
      tracks: {
        findById: async () => ({ ...track, formator_ids: ['f1'] }),
        findAll: async () => [track],
        findByFormator: async () => [track],
      },
      progress: { findByUser: async () => [] },
      getUser: async () => ({
        id: 'u1',
        name: 'João',
        email: 'j@r.o',
        role: 'recantiano',
        created_at: '',
      }),
      getUsersByRole: async () => [],
      notify: async () => {},
      notifyMany: async () => {},
    });
    const reqEnr = await enrollment.request('u1', 't1');
    expect(reqEnr.id).toBe('en-1');

    const prayer = new PrayerService({
      intentions: {
        create: async (d) => ({ id: 'pi-1', ...d }),
        get: async () =>
          ({
            id: 'pi-1',
            title: 'Paz',
            created_by: 'u1',
            prayer_count: 0,
            created_at: '',
          }) as never,
        update: async () => null,
        listRecent: async () => [],
        listByUser: async () => [],
      },
      logs: {
        findByUserAndIntention: async () => null,
        create: async (d) => ({ id: 'pl-1', ...d }),
      },
      getUser: async () => null,
      notify: async () => {},
    });
    expect((await prayer.list()).length).toBe(0);
    expect((await prayer.listMine('u1')).length).toBe(0);
    await expect(
      prayer.create({ user_id: 'u1', body: '  ', kind: 'agradecimento' }),
    ).rejects.toThrow(/vazia/i);

    const progSvc = new ProgressService({
      findByUserAndLesson: async () => null,
      findByUserAndTrack: async () => [],
      findByUser: async () => [],
      upsert: async (userId, lessonId, d) => ({
        id: `${userId}_${lessonId}`,
        user_id: userId,
        lesson_id: lessonId,
        module_id: 'm1',
        track_id: 't1',
        status: d.status ?? 'in_progress',
        video_watch_seconds: 0,
        video_watch_percent: 0,
        video_last_position_seconds: 0,
        reflection_submitted: false,
        quiz_passed: false,
        forum_post_made: false,
        created_at: '',
        updated_at: '',
      }),
      getOrCreate: async (u, l, m, t) => ({
        id: `${u}_${l}`,
        user_id: u,
        lesson_id: l,
        module_id: m,
        track_id: t,
        status: 'unlocked',
        video_watch_seconds: 0,
        video_watch_percent: 0,
        video_last_position_seconds: 0,
        reflection_submitted: false,
        quiz_passed: false,
        forum_post_made: false,
        created_at: '',
        updated_at: '',
      }),
      subscribe: () => () => {},
    });
    expect((await progSvc.markCompleted('u1', 'l1')).status).toBe('completed');

    expect(kindFromMime('video/mp4')).toBe('video');
    expect(kindFromMime('audio/mpeg')).toBe('audio');
    expect(kindFromMime('application/pdf')).toBe('image');
    const media = new MediaService(
      {
        findByHash: async () => null,
        findRecent: async () => [],
        searchByName: async () => [],
        create: async (d) => ({ id: 'ma1', ...d }),
      },
      {
        hashFn: async () => 'h-1',
        fetchFn: (async () => ({
          ok: false,
          json: async () => ({ error: 'Falhou' }),
        })) as unknown as typeof fetch,
      },
    );
    await expect(
      media.upload({
        file: new File(['abc'], 'a.png', { type: 'image/png' }),
        userId: 'u1',
      }),
    ).rejects.toThrow('Falhou');

    const refl = new ReflectionService({
      findById: async () => null,
      findByUser: async () => [],
      findByLesson: async () => null,
      findByTracks: async () => [],
      findByTracksAndStatus: async () => [],
      create: async (d) => ({ id: 'rf-1', ...d }),
      update: async () => null,
      remove: async () => {},
    });
    await expect(refl.submit('missing')).rejects.toThrow(/não encontrada/i);
  });
});
