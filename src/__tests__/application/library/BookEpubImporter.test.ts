import JSZip from 'jszip';
import { bookEpubImporter } from '@/application/library/BookEpubImporter';

async function buildEpub(): Promise<File> {
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`,
  );
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>Livro de Teste</dc:title>
    <dc:creator>Autora</dc:creator>
    <dc:language>pt-BR</dc:language>
    <dc:description>Descrição curta.</dc:description>
    <dc:date>2024-01-01</dc:date>
    <dc:identifier>9781234567890</dc:identifier>
    <meta name="cover" content="cover-img"/>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="c1" href="Text/chapter-1.xhtml" media-type="application/xhtml+xml"/>
    <item id="c2" href="Text/chapter-2.xhtml" media-type="application/xhtml+xml"/>
    <item id="cover-img" href="Images/cover.jpg" media-type="image/jpeg"/>
    <item id="back-cover-img" href="Images/back-cover.jpg" media-type="image/jpeg"/>
  </manifest>
  <spine>
    <itemref idref="nav" linear="no"/>
    <itemref idref="c1"/>
    <itemref idref="c2"/>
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
        <li><a href="Text/chapter-1.xhtml">Introdução</a></li>
        <li><a href="Text/chapter-2.xhtml">Primeira Parte</a>
          <ol>
            <li><a href="Text/chapter-2.xhtml">Capítulo Primeiro</a></li>
          </ol>
        </li>
      </ol>
    </nav>
  </body>
</html>`,
  );
  zip.file(
    'OEBPS/Text/chapter-1.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
  <body>
    <h1>Introdução</h1>
    <p>Um <strong>parágrafo</strong> com <em>ênfase</em>.<a href="#fn1">1</a></p>
    <blockquote><p>Uma citação.</p></blockquote>
    <aside id="fn1" epub:type="footnote">
      <p>Nota importada <a href="#ref1">voltar</a>.</p>
    </aside>
  </body>
</html>`,
  );
  zip.file(
    'OEBPS/Text/chapter-2.xhtml',
    `<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml">
  <body>
    <h1>Capítulo Primeiro</h1>
    <ul><li>Item A</li><li>Item B</li></ul>
    <table>
      <thead><tr><th>Ano</th><th>Evento</th></tr></thead>
      <tbody><tr><td>1567</td><td>Nascimento</td></tr></tbody>
    </table>
  </body>
</html>`,
  );
  zip.file('OEBPS/Images/cover.jpg', new Uint8Array([1, 2, 3]));
  zip.file('OEBPS/Images/back-cover.jpg', new Uint8Array([4, 5, 6]));

  const buffer = await zip.generateAsync({ type: 'arraybuffer' });
  return new File([buffer], 'book.epub', { type: 'application/epub+zip' });
}

async function buildEpubFile(name: string, files: Record<string, string>): Promise<File> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return new File([await zip.generateAsync({ type: 'arraybuffer' })], name, {
    type: 'application/epub+zip',
  });
}

describe('BookEpubImporter', () => {
  it('converte metadata, spine e XHTML em rascunho de livro', async () => {
    const draft = await bookEpubImporter.parse(await buildEpub());

    expect(draft.title).toBe('Livro de Teste');
    expect(draft.author).toBe('Autora');
    expect(draft.language).toBe('pt-BR');
    expect(draft.isbn).toBe('9781234567890');
    expect(draft.year).toBe(2024);
    expect(draft.sourceIdentifier).toBe('9781234567890');
    expect(draft.sourceHash).toMatch(/^(sha256:[a-f0-9]{64}|fnv1a:\d+:[a-f0-9]{8})$/);
    expect(draft.duplicateKey).toBe('isbn:9781234567890');
    expect(draft.coverImage?.file.name).toBe('cover.jpg');
    expect(draft.coverImage?.mediaType).toBe('image/jpeg');
    expect(draft.backCoverImage?.file.name).toBe('back-cover.jpg');
    expect(draft.chapters).toHaveLength(2);
    expect(draft.chapters[0]).toMatchObject({ title: 'Introdução', kind: 'introduction' });
    expect(draft.chapters[0].blocks.map((block) => block.kind)).toEqual(['paragraph', 'quote']);
    expect(draft.chapters[0].blocks[0].content).toContain('[^1]');
    expect(draft.chapters[0].footnotes).toEqual([
      expect.objectContaining({ number: 1, content: 'Nota importada .' }),
    ]);
    expect(draft.chapters[1].blocks.map((block) => block.kind)).toEqual(['list', 'paragraph']);
    expect(draft.chapters[1].blocks[1].content).toContain('| Ano | Evento |');
    expect(draft.chapters[1].title_level).toBe(2);
  });

  it('suporta NCX fallback, titlepage credits, elementos variados, maxChapters e valida erros', async () => {
    const zip = new JSZip();
    zip.file(
      'META-INF/container.xml',
      '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
    );
    zip.file(
      'content.opf',
      `<package xmlns="http://www.idpf.org/2007/opf" version="2.0">
        <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
          <dc:title>Manual Devocional</dc:title>
        </metadata>
        <manifest>
          <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
          <item id="tp" href="titlepage.xhtml" media-type="application/xhtml+xml"/>
          <item id="c1" href="pref.xhtml" media-type="application/xhtml+xml"/>
          <item id="empty" href="empty.xhtml" media-type="application/xhtml+xml"/>
          <item id="missing" href="missing.xhtml" media-type="application/xhtml+xml"/>
          <item id="capa" href="Images/capa.png" media-type="image/png" properties="cover-image"/>
        </manifest>
        <spine>
          <itemref idref="tp"/>
          <itemref idref="c1"/>
          <itemref idref="empty"/>
          <itemref idref="missing"/>
        </spine>
      </package>`,
    );
    zip.file(
      'toc.ncx',
      `<ncx><navMap><navPoint><navLabel><text>Prefácio</text></navLabel><content src="pref.xhtml"/><navPoint><navLabel><text>Sub</text></navLabel><content src="sub.xhtml"/></navPoint></navPoint></navMap></ncx>`,
    );
    zip.file(
      'titlepage.xhtml',
      `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body epub:type="titlepage"><h1 class="title">Manual Devocional</h1><p class="author">Padre X</p><p class="publisher">Ed. Recanto</p></body></html>`,
    );
    zip.file(
      'pref.xhtml',
      `<html xmlns="http://www.w3.org/1999/xhtml"><body><p>Texto com <br/>quebra e <img src="https://cdn.ex.com/a.png" alt="Img"/><a href="https://ex.com">site</a>.</p><ol><li>Passo um</li></ol><hr/><pre>codigo</pre></body></html>`,
    );
    zip.file('empty.xhtml', '<html xmlns="http://www.w3.org/1999/xhtml"><body></body></html>');
    zip.file('Images/capa.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47]));

    const file = new File([await zip.generateAsync({ type: 'arraybuffer' })], 'manual.epub');
    const draft = await bookEpubImporter.parse(file, { maxChapters: 3 });
    expect(draft.duplicateKey).toBe('book:manual devocional::');
    expect(draft.coverImage?.mediaType).toBe('image/png');
    expect(draft.chapters[0].kind).toBe('credits');
    expect(draft.chapters[1].kind).toBe('preface');
    expect(draft.warnings.length).toBeGreaterThanOrEqual(2);

    await expect(bookEpubImporter.parse(new File(['x'], 'doc.pdf'))).rejects.toThrow(
      'Selecione um arquivo .epub',
    );

    const badZip = new File([await new JSZip().generateAsync({ type: 'arraybuffer' })], 'bad.epub');
    await expect(bookEpubImporter.parse(badZip)).rejects.toThrow('META-INF/container.xml');
  });

  it('explica containers e pacotes inválidos e EPUBs sem conteúdo textual', async () => {
    const badXml = await buildEpubFile('bad-container.epub', {
      'META-INF/container.xml': '<container><rootfiles>',
    });
    await expect(bookEpubImporter.parse(badXml)).rejects.toThrow('container.xml inválido.');

    const noRootfile = await buildEpubFile('no-rootfile.epub', {
      'META-INF/container.xml': '<container><rootfiles><rootfile/></rootfiles></container>',
    });
    await expect(bookEpubImporter.parse(noRootfile)).rejects.toThrow(
      'EPUB sem package document OPF.',
    );

    const missingOpf = await buildEpubFile('missing-opf.epub', {
      'META-INF/container.xml':
        '<container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>',
    });
    await expect(bookEpubImporter.parse(missingOpf)).rejects.toThrow(
      'Arquivo OPF não encontrado: OEBPS/content.opf.',
    );

    const emptyPackage = await buildEpubFile('empty-book.epub', {
      'META-INF/container.xml':
        '<container><rootfiles><rootfile full-path="content.opf"/></rootfiles></container>',
      'content.opf':
        '<package xmlns="http://www.idpf.org/2007/opf"><metadata/><manifest/><spine/></package>',
    });
    await expect(bookEpubImporter.parse(emptyPackage)).rejects.toThrow(
      'Nenhum capítulo textual foi encontrado no EPUB.',
    );
  });
});
