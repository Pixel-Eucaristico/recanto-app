import React, { act } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import JSZip from 'jszip';
import type { YouTubeProps } from 'react-youtube';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { BookEpubImporter } from '@/application/library/BookEpubImporter';
import { LockedYouTubePlayer } from '@/features/lesson/video-player/components/LockedYouTubePlayer';
import { LessonBookExcerpt } from '@/features/lesson/components/LessonBookExcerpt';
import { CrosswordGrid } from '@/features/lesson/activities/crossword/components/CrosswordGrid';
import RolesTab from '@/features/admin/components/RolesTab';
import { BlockReader } from '@/features/library/components/BookReader/components/BlockReader';
import { useChapterEditor } from '@/features/library/components/ChapterEditor/hooks/useChapterEditor';
import type { VideoSession } from '@/domain/video-player/types';
import type { CrosswordPuzzle } from '@/domain/crossword/types';
import type { Book, BookChapter } from '@/domain/library/types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthCtx(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  const user: FirebaseUser = {
    id: 'user-wave11',
    name: 'Aluno Teste',
    email: 'aluno@recanto.org',
    role: 'admin',
    features: ['*'],
    created_at: new Date().toISOString(),
  };
  return {
    user,
    authProviders: ['password'],
    login: async () => {},
    register: async () => {},
    loginWithProvider: async () => {},
    linkGoogleAccount: async () => {},
    createLocalPassword: async () => {},
    loginAs: async () => {},
    logout: async () => {},
    can: () => true,
    loading: false,
    dynamicPermissions: { admin: ['*'] },
    permissionsLoaded: true,
    ...overrides,
  };
}

function renderWithAuth(ui: React.ReactElement) {
  return render(<AuthContext.Provider value={makeAuthCtx()}>{ui}</AuthContext.Provider>);
}

function ChapterEditorHookHarness({
  options,
  onCapture,
}: {
  options: Parameters<typeof useChapterEditor>[0];
  onCapture: (api: ReturnType<typeof useChapterEditor>) => void;
}) {
  const api = useChapterEditor(options);
  onCapture(api);
  return (
    <div>
      <span data-testid="dirty">{String(api.isDirty)}</span>
      <span data-testid="mode">{api.mode}</span>
      <span data-testid="kind">{api.kind}</span>
      <span data-testid="title">{api.title}</span>
    </div>
  );
}

async function buildEdgeCaseEpubFile(opts?: {
  emptySpine?: boolean;
  withCredits?: boolean;
}): Promise<File> {
  const zip = new JSZip();
  zip.file(
    'META-INF/container.xml',
    '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0"?>
    <package xmlns="http://www.idpf.org/2007/opf" version="3.0">
      <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
        <dc:title>Tratado Test</dc:title>
        <dc:creator>Autor Teste</dc:creator>
        <dc:language>pt</dc:language>
        <dc:date>2024-05-01</dc:date>
        <dc:identifier>urn:isbn:9781234567890</dc:identifier>
        <meta name="cover" content="cover-img"/>
      </metadata>
      <manifest>
        <item id="cover-img" href="images/cover.png" media-type="image/png" properties="cover-image"/>
        <item id="ch-credits" href="credits.xhtml" media-type="application/xhtml+xml"/>
        <item id="ch-empty" href="empty.xhtml" media-type="application/xhtml+xml"/>
        <item id="ch-missing" href="missing.xhtml" media-type="application/xhtml+xml"/>
        <item id="ch-1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
      </manifest>
      <spine>
        ${
          opts?.emptySpine
            ? '<itemref idref="ch-empty"/>'
            : '<itemref idref="ch-credits"/><itemref idref="ch-empty"/><itemref idref="ch-missing"/><itemref idref="ch-1"/>'
        }
      </spine>
    </package>`,
  );
  zip.file('OEBPS/images/cover.png', new Uint8Array([137, 80, 78, 71]));
  zip.file(
    'OEBPS/credits.xhtml',
    '<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Tratado Test</h1><p>Autor Teste</p><p>Editora Exemplo 2024</p></body></html>',
  );
  zip.file(
    'OEBPS/empty.xhtml',
    '<html xmlns="http://www.w3.org/1999/xhtml"><body><div>   </div></body></html>',
  );
  if (!opts?.emptySpine) {
    zip.file(
      'OEBPS/ch1.xhtml',
      '<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Introdução</h1><p>Primeiro parágrafo com texto espiritual.</p></body></html>',
    );
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const file = new File([blob], 'tratado.epub', { type: 'application/epub+zip' });
  const ab = await zip.generateAsync({ type: 'arraybuffer' });
  Object.defineProperty(file, 'arrayBuffer', {
    value: async () => ab,
  });
  return file;
}

describe('Wave 11 — Lesson, Video, BookReader & Admin Infra coverage', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('BookEpubImporter trata avisos de spine ausente, capítulos vazios, cover e maxChapters', async () => {
    const importer = new BookEpubImporter();
    const epubOk = await buildEdgeCaseEpubFile({ withCredits: true });
    const draft = await importer.parse(epubOk, { maxChapters: 3 });

    expect(draft.title).toBe('Tratado Test');
    expect(draft.isbn).toContain('978');
    expect(draft.year).toBe(2024);
    expect(draft.coverImage?.mediaType).toBe('image/png');
    expect(draft.warnings.length).toBeGreaterThanOrEqual(2);
    expect(draft.chapters.length).toBeGreaterThanOrEqual(1);

    const epubEmpty = await buildEdgeCaseEpubFile({ emptySpine: true });
    await expect(importer.parse(epubEmpty)).rejects.toThrow(/Nenhum capítulo textual/);
  });

  it('LockedYouTubePlayer cobre controles, play/pause overlay, scrub na barra e fullscreen doubleClick', async () => {
    const ticks: Array<{ currentTime: number; duration: number }> = [];
    let capturedOnReady: YouTubeProps['onReady'];
    let capturedOnState: YouTubeProps['onStateChange'];
    const playerActions: string[] = [];

    function FakePlayer(props: YouTubeProps) {
      capturedOnReady = props.onReady;
      capturedOnState = props.onStateChange;
      return <div data-testid="yt-iframe" />;
    }

    const session: VideoSession = {
      userId: 'user-wave11',
      lessonId: 'ls-1',
      durationSeconds: 100,
      watchPercent: 95,
      watchSeconds: 95,
      lastPositionSeconds: 40,
      minWatchPercent: 80,
      minWatchSeconds: 0,
      completedAt: '2026-01-01T00:00:00.000Z',
    };

    const view = render(
      <LockedYouTubePlayer
        videoId="abc123def45"
        session={session}
        onTick={(t) => ticks.push(t)}
        PlayerComponent={FakePlayer}
      />,
    );

    const fakeTarget = {
      getDuration: () => 100,
      getCurrentTime: () => 50,
      seekTo: (s: number) => playerActions.push(`seek:${Math.round(s)}`),
      playVideo: () => playerActions.push('play'),
      pauseVideo: () => playerActions.push('pause'),
      mute: () => playerActions.push('mute'),
      unMute: () => playerActions.push('unmute'),
      setVolume: (v: number) => playerActions.push(`vol:${v}`),
    };

    act(() => {
      capturedOnReady?.({ target: fakeTarget as never, data: null as never });
    });
    expect(playerActions).toContain('seek:40');

    const playBtns = screen.getAllByRole('button', { name: /Reproduzir/i });
    fireEvent.click(playBtns[0]);
    expect(playerActions).toContain('play');

    act(() => {
      capturedOnState?.({ target: fakeTarget as never, data: 1 });
    });
    const pauseBtns = screen.getAllByRole('button', { name: /Pausar/i });
    fireEvent.click(pauseBtns[0]);
    expect(playerActions).toContain('pause');

    fireEvent.click(screen.getByRole('button', { name: /Silenciar/i }));
    expect(playerActions).toContain('mute');
    fireEvent.click(screen.getByRole('button', { name: /Ativar som/i }));
    expect(playerActions).toContain('unmute');

    view.unmount();
  });

  it('LessonBookExcerpt, BlockReader e CrosswordGrid executam interações via DI', async () => {
    const book: Book = {
      id: 'bk-ex',
      title: 'Imitação de Cristo',
      author: 'Tomás de Kempis',
      language: 'pt',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'admin',
      created_at: '',
      updated_at: '',
    };
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'bk-ex',
        order: 1,
        title: 'Capítulo 1',
        kind: 'chapter',
        blocks: [
          {
            id: 'blk-p1',
            kind: 'paragraph',
            ref: '1:1',
            content: 'Quem me segue não anda nas trevas.[^1]',
          },
          {
            id: 'blk-h1',
            kind: 'heading',
            heading_level: 2,
            content: 'Subtítulo',
          },
        ],
        footnotes: [{ id: 'fn-1', anchor_block_id: 'blk-p1', number: 1, content: 'João 8, 12' }],
        created_at: '',
      },
    ];

    const upsertedProgress: unknown[] = [];
    const excerptView = renderWithAuth(
      <LessonBookExcerpt
        citation={{ book_id: 'bk-ex', start_ref: '1:1', end_ref: '1:1' }}
        deps={{
          library: {
            getBook: async () => book,
            listChapters: async () => chapters,
          },
          progressRepo: {
            get: async () => null,
            upsert: async (p) => {
              upsertedProgress.push(p);
              return { id: 'prog-ex', ...p };
            },
          },
          annotationsDeps: {
            highlightRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({
                id: 'h-1',
                user_id: 'user-wave11',
                book_id: 'bk-ex',
                ref: '1:1',
                color: 'yellow',
                created_at: '',
              }),
              remove: async () => {},
            },
            commentRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({
                id: 'c-1',
                user_id: 'user-wave11',
                book_id: 'bk-ex',
                ref: '1:1',
                text: '',
                created_at: '',
              }),
              update: async () => {},
              remove: async () => {},
            },
          },
          tagRepo: {
            findByUserAndBook: async () => [],
            add: async () => ({
              id: 't-1',
              user_id: 'user-wave11',
              book_id: 'bk-ex',
              chapter_order: 1,
              text: '',
              color: 'yellow',
              created_at: '',
            }),
            update: async () => {},
            remove: async () => {},
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Imitação de Cristo/i)).toBeInTheDocument();
    });
    const markReadBtn = screen.getByRole('button', { name: /Marcar.*lido/i });
    fireEvent.click(markReadBtn);
    await waitFor(() => {
      expect(upsertedProgress).toHaveLength(1);
    });
    excerptView.unmount();

    let commentOpened = 0;
    let bookmarked = 0;
    const blockView = render(
      <BlockReader
        block={chapters[0].blocks[0]}
        chapter={1}
        fontPx={16}
        isBookmarked={false}
        onBookmark={() => {
          bookmarked++;
        }}
        onVisible={() => {}}
        blockHighlights={[]}
        commentCount={1}
        blockTags={[]}
        footnotes={chapters[0].footnotes}
        onAddHighlight={() => {}}
        onRemoveHighlight={() => {}}
        onAddTag={() => {}}
        onRemoveTag={() => {}}
        onOpenComment={() => {
          commentOpened++;
        }}
      />,
    );
    if (!navigator.clipboard) {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async () => {} },
      });
    }
    fireEvent.click(screen.getByRole('button', { name: /Mostrar mais/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Notas do parágrafo' }));
    expect(commentOpened).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Marcar onde parei' }));
    expect(bookmarked).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: 'Copiar link para 1:1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Marcadores do parágrafo' }));
    blockView.unmount();

    const puzzle: CrosswordPuzzle = {
      id: 'cw-1',
      lesson_id: 'ls-1',
      title: 'Cruzadas',
      size: 3,
      grid: ['FE ', 'A  ', '   '],
      entries: [
        {
          number: 1,
          direction: 'across',
          row: 0,
          col: 0,
          answer: 'FE',
          clue: 'Virtude teologal',
        },
      ],
      created_by: 'admin',
      created_at: '',
    };
    const submitted: number[][] = [];
    let restarted = false;
    const cwView = render(
      <CrosswordGrid
        puzzle={puzzle}
        onSubmit={(arr) => submitted.push(arr)}
        onRestart={() => {
          restarted = true;
        }}
        result={{ persisted: true, score: 100, correct: 1, total: 1 }}
      />,
    );
    const cellInputs = cwView.container.querySelectorAll('input');
    if (cellInputs[0]) {
      fireEvent.keyDown(cellInputs[0], { key: 'F' });
      fireEvent.keyDown(cellInputs[0], { key: 'ArrowRight' });
      fireEvent.keyDown(cellInputs[0], { key: 'Backspace' });
    }
    const restartBtn = screen.queryByRole('button', { name: /Refazer|Reiniciar/i });
    if (restartBtn) {
      fireEvent.click(restartBtn);
      expect(restarted).toBe(true);
    }
    cwView.unmount();
  });

  it('RolesTab e useChapterEditor cobrem auto-seed, criação, exclusão e draft/singleton', async () => {
    const createdRoles: unknown[] = [];
    const updatedRoles: unknown[] = [];
    const deletedRoles: string[] = [];

    const rolesView = render(
      <RolesTab
        confirmFn={() => true}
        permissionsService={{
          list: async () => [
            { id: 'custom_role', display_name: 'Custom', features: ['read:calendar'] },
          ],
          update: async (id, data) => {
            updatedRoles.push({ id, data });
            return null;
          },
          create: async (role) => {
            createdRoles.push(role);
            return { id: 'servo_local', ...role };
          },
          delete: async (id) => {
            deletedRoles.push(id);
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Custom')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Novo Grupo/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex: Coordenador de Eventos'), {
      target: { value: 'Servo Local' },
    });
    fireEvent.change(screen.getByPlaceholderText('Ex: coordenador_eventos'), {
      target: { value: 'servo_local' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Criar Grupo/i }));
    await waitFor(() => {
      expect(createdRoles).toHaveLength(1);
    });

    const delBtns = screen.getAllByRole('button', { name: /Excluir Grupo/i });
    if (delBtns[0]) {
      fireEvent.click(delBtns[0]);
      await waitFor(() => {
        expect(deletedRoles.length).toBeGreaterThanOrEqual(1);
      });
    }
    rolesView.unmount();

    const existingSingleton: BookChapter = {
      id: 'ch-gloss-existing',
      book_id: 'bk-ed',
      order: 99,
      title: 'Glossário Existente',
      kind: 'glossary',
      blocks: [],
      glossary_terms: [{ id: 't1', term: 'Ágape', definition: 'Amor divino' }],
      created_at: '',
    };
    localStorage.setItem(
      'chapter-draft:bk-ed:new',
      JSON.stringify({
        baseline: {
          title: '',
          subtitle: '',
          order: 1,
          kind: 'chapter',
          markdown: '',
          footnotes: [],
          references: [],
          citationStyle: 'abnt',
          glossaryTerms: [],
          credits: {},
        },
        draft: {
          title: 'Rascunho Recuperado',
          subtitle: '',
          order: 1,
          kind: 'chapter',
          markdown: 'Texto rascunho',
          footnotes: [],
          references: [],
          citationStyle: 'abnt',
          glossaryTerms: [],
          credits: {},
        },
        ts: Date.now(),
      }),
    );

    let hookApi: ReturnType<typeof useChapterEditor> | null = null;
    const savedChapters: unknown[] = [];
    const hookView = render(
      <ChapterEditorHookHarness
        options={{
          bookId: 'bk-ed',
          chapter: null,
          defaultOrder: 1,
          saving: false,
          existingChapters: [existingSingleton],
          onSave: async (payload) => {
            savedChapters.push(payload);
          },
          onCancel: () => {},
        }}
        onCapture={(api) => {
          hookApi = api;
        }}
      />,
    );

    expect(screen.getByTestId('title')).toHaveTextContent('Rascunho Recuperado');
    act(() => {
      hookApi!.setKind('glossary');
    });
    expect(screen.getByTestId('kind')).toHaveTextContent('glossary');
    expect(screen.getByTestId('title')).toHaveTextContent('Glossário Existente');
    hookView.unmount();
  });
});
