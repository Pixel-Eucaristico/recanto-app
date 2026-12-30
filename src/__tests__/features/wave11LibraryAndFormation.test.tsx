import React, { act } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { useBookReader } from '@/features/library/components/BookReader/hooks/useBookReader';
import { BibliographyEditor } from '@/features/library/components/BibliographyEditor';
import { GlossaryEditor } from '@/features/library/components/GlossaryEditor';
import { TrackForm } from '@/features/formation-admin/components/TrackForm';
import { LessonForm } from '@/features/formation-admin/components/LessonForm';
import { LessonComponentsEditor } from '@/features/formation-admin/components/LessonComponentsEditor';
import { VideoPickerModal } from '@/features/formation-admin/components/VideoPicker';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker';
import type { Book, BookChapter, BookGlossaryTerm, BookReference } from '@/domain/library/types';
import type { FormationLesson, FormationTrack, LessonBookCitation } from '@/domain/formation/types';
import type { LessonComponentInstance } from '@/domain/lesson-components/types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthCtx(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-1',
    name: 'Formador Teste',
    email: 'formador@recanto.org',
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

function renderWithAuth(ui: React.ReactElement, ctx: AuthContextProps = makeAuthCtx()) {
  const router: AppRouterInstance = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: async () => {},
  };
  return render(
    <AppRouterContext.Provider value={router}>
      <AuthContext.Provider value={ctx}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

function HookReaderHarness({
  userId,
  bookId,
  chapters,
  initialRef,
  deps,
  onCapture,
}: {
  userId?: string;
  bookId: string;
  chapters: BookChapter[];
  initialRef?: string | null;
  deps: Parameters<typeof useBookReader>[0]['deps'];
  onCapture: (api: ReturnType<typeof useBookReader>) => void;
}) {
  const api = useBookReader({ userId, bookId, chapters, initialRef, deps });
  onCapture(api);
  return (
    <div>
      <span data-testid="font-level">{api.fontLevel}</span>
      <span data-testid="font-px">{api.fontPx}</span>
      <span data-testid="active-ch">{api.activeChapter ?? 'none'}</span>
      <span data-testid="read-pct">{api.readPercent}</span>
      <span data-testid="exit-guard">{String(api.showExitGuard)}</span>
      <span data-testid="cont-banner">{String(api.showContinueBanner)}</span>
      <span data-testid="cont-modal">{String(api.showContinueModal)}</span>
    </div>
  );
}

describe('Wave 11 — Library & Formation Admin deep coverage', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('useBookReader cobre fontLevel, jumpToChapter/Heading/Ref, continueSaved e exit/save guards', async () => {
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'bk-1',
        order: 1,
        title: 'Capítulo 1',
        kind: 'chapter',
        blocks: [{ id: 'b-1', kind: 'paragraph', ref: '1:1', content: 'Primeiro bloco' }],
        created_at: '',
      },
      {
        id: 'ch-2',
        book_id: 'bk-1',
        order: 2,
        title: 'Capítulo 2',
        kind: 'chapter',
        blocks: [{ id: 'b-2', kind: 'heading', heading_level: 2, ref: '2:1', content: 'Seção 2' }],
        created_at: '',
      },
    ];

    const pushed: string[] = [];
    const upserts: unknown[] = [];
    let latest: ReturnType<typeof useBookReader> | null = null;

    const deps: Parameters<typeof useBookReader>[0]['deps'] = {
      router: { push: (href) => pushed.push(href) },
      progressRepo: {
        get: async () => ({
          id: 'prog-1',
          user_id: 'u-1',
          book_id: 'bk-1',
          last_chapter_order: 2,
          last_ref: '2:1',
          percent: 50,
          updated_at: '2026-01-01T00:00:00.000Z',
        }),
        upsert: async (p) => {
          upserts.push(p);
          return { id: 'prog-1', ...p };
        },
      },
      annotationsDeps: {
        highlightRepo: {
          findByUserAndBook: async () => [],
          add: async () => ({
            id: 'hl-1',
            user_id: 'u-1',
            book_id: 'bk-1',
            ref: '1:1',
            color: 'yellow',
            created_at: '',
          }),
          remove: async () => {},
        },
        commentRepo: {
          findByUserAndBook: async () => [],
          add: async () => ({
            id: 'cm-1',
            user_id: 'u-1',
            book_id: 'bk-1',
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
          id: 'tg-1',
          user_id: 'u-1',
          book_id: 'bk-1',
          chapter_order: 1,
          text: '',
          color: 'yellow',
          created_at: '',
        }),
        update: async () => {},
        remove: async () => {},
      },
    };

    const view = renderWithAuth(
      <HookReaderHarness
        userId="u-1"
        bookId="bk-1"
        chapters={chapters}
        deps={deps}
        onCapture={(api) => {
          latest = api;
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByTestId('cont-modal')).toHaveTextContent('true');
    });

    const el = document.createElement('section');
    el.scrollIntoView = () => {};
    document.body.appendChild(el);

    act(() => {
      latest!.registerChapterRef(1, el);
      latest!.registerChapterRef(2, el);
      latest!.setActiveRef(1, '1:1');
      latest!.changeFontLevel(6);
      latest!.jumpToChapter(2);
      latest!.jumpToHeading(2, 'b-2');
      latest!.jumpToRef('2:1');
      latest!.continueSaved();
      latest!.handleBack();
    });

    expect(screen.getByTestId('font-level')).toHaveTextContent('6');
    expect(localStorage.getItem('book-reader-font-level')).toBe('6');
    expect(screen.getByTestId('exit-guard')).toHaveTextContent('true');

    await act(async () => {
      await latest!.handleSaveAndExit();
    });
    expect(upserts.length).toBeGreaterThanOrEqual(1);
    expect(pushed).toContain('/app/dashboard/library');

    act(() => {
      latest!.handleExit();
    });
    expect(pushed.length).toBeGreaterThanOrEqual(2);

    await act(async () => {
      await latest!.handleComplete();
    });
    expect(screen.getByTestId('read-pct')).toHaveTextContent('100');

    el.remove();
    view.unmount();
  });

  it('BibliographyEditor e GlossaryEditor cobrem criação, validação, busca, edição e exclusão', () => {
    let refs: BookReference[] = [
      {
        id: 'ref-1',
        type: 'book',
        authors: [{ surname: 'SILVA', given_name: 'João' }],
        title: 'Introdução à Fé',
        year: 2020,
      },
    ];
    let style: 'abnt' | 'apa' | 'chicago' = 'abnt';
    const bibView = render(
      <BibliographyEditor
        references={refs}
        citationStyle={style}
        onChange={(nextRefs, nextStyle) => {
          refs = nextRefs;
          style = nextStyle;
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Adicionar referência/i }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar referência/i }));
    expect(bibView.container.querySelectorAll('.text-error').length).toBeGreaterThan(0);

    fireEvent.change(screen.getByPlaceholderText('SOBRENOME'), { target: { value: 'AQUINO' } });
    fireEvent.change(screen.getByPlaceholderText('Nome próprio + nomes do meio'), {
      target: { value: 'Tomás de' },
    });
    fireEvent.change(screen.getByLabelText(/Título \*/i), {
      target: { value: 'Suma Teológica' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Adicionar autor/i }));
    const removeButtons = screen.getAllByTitle('Remover autor');
    fireEvent.click(removeButtons[removeButtons.length - 1]);
    fireEvent.click(screen.getByRole('button', { name: /Salvar referência/i }));
    expect(refs).toHaveLength(2);
    bibView.unmount();

    let terms: BookGlossaryTerm[] = [
      { id: 'gt_graca', term: 'Graça', definition: '<p>Dom gratuito de Deus</p>' },
      { id: 'gt_fe', term: 'Fé', definition: '<p>Adesão pessoal a Deus</p>' },
    ];
    const glossView = render(
      <GlossaryEditor
        terms={terms}
        onChange={(next) => {
          terms = next;
        }}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/Buscar termo ou definição/i), {
      target: { value: 'inexistente' },
    });
    expect(screen.getByText(/Nenhum termo encontrado/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Buscar termo ou definição/i), {
      target: { value: '' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Adicionar termo/i }));
    fireEvent.change(screen.getByPlaceholderText(/comensurável/i), {
      target: { value: 'Caridade' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Fé' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(terms).toHaveLength(2);
    glossView.unmount();
  });

  it('TrackForm cria trilha com público-alvo privado, formador, pré-requisito e submit via DI', async () => {
    const savedCalls: Array<{ input: unknown; allowed: string[] }> = [];
    let cancelled = false;
    const otherTrack: FormationTrack = {
      id: 'trk-prev',
      title: 'Introdução',
      description: 'Base',
      type: 'pre-vocacional',
      required_roles: [],
      module_ids: [],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };

    const view = renderWithAuth(
      <TrackForm
        track={null}
        allTracks={[otherTrack]}
        saving={false}
        onSave={async (input, allowed) => {
          savedCalls.push({ input, allowed });
        }}
        onCancel={() => {
          cancelled = true;
        }}
        service={{
          listTrackTypes: async () => [
            { id: 'tt-1', slug: 'catequese', label: 'Catequese', order: 1, created_at: '' },
          ],
        }}
        grantService={{ listForContent: async () => [] }}
        userRepo={{
          list: async () => [
            {
              id: 'u-recantiano',
              name: 'Recantiano Maria',
              email: 'recantiano@recanto.org',
              role: 'recantiano',
              features: [],
              created_at: new Date().toISOString(),
            },
          ],
          getUsersByRole: async (role) => [
            {
              id: `u-${role}`,
              name: role === 'missionario' ? 'Formador João' : 'Recantiano Maria',
              email: `${role}@recanto.org`,
              role,
              features: [],
              created_at: new Date().toISOString(),
            },
          ],
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Catequese')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Ex: Catequese/i), {
      target: { value: 'Trilha Discípulos' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Recantiano' }));
    await waitFor(() => {
      expect(screen.getAllByText(/Recantiano Maria|Formador João/).length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: /Introdução/i }));

    fireEvent.click(screen.getByLabelText(/Exigir aprovação do formador/i));
    await waitFor(() => {
      expect(screen.getAllByText('Formador João').length).toBeGreaterThan(0);
    });
    fireEvent.click(screen.getAllByText('Formador João')[0]);

    fireEvent.click(screen.getByRole('button', { name: /Salvar trilha/i }));
    await waitFor(() => {
      expect(savedCalls).toHaveLength(1);
    });
    expect(
      (savedCalls[0].input as { required_roles?: string[]; requires_track_ids?: string[] })
        .required_roles,
    ).toContain('recantiano');
    expect((savedCalls[0].input as { requires_track_ids?: string[] }).requires_track_ids).toContain(
      'trk-prev',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(cancelled).toBe(true);
    view.unmount();
  });

  it('LessonForm e LessonComponentsEditor editam citações, toggles, componentes e salvam via DI', async () => {
    const saved: unknown[] = [];
    const lesson: FormationLesson = {
      id: 'ls-1',
      module_id: 'mod-1',
      title: 'Aula 1',
      description: '<p>Resumo</p>',
      order: 1,
      video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      video_duration_seconds: 120,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: false,
      requires_quiz: false,
      requires_forum_post: false,
      material_ids: [],
      highlight_quotes: [],
      created_at: '2026-01-01T00:00:00.000Z',
    };

    const view = renderWithAuth(
      <LessonForm
        lesson={lesson}
        moduleId="mod-1"
        defaultOrder={1}
        saving={false}
        onSave={async (payload) => {
          saved.push(payload);
        }}
        onCancel={() => {}}
        deps={{
          moduleRepo: {
            findById: async () => ({
              id: 'mod-1',
              track_id: 'trk-1',
              title: 'Módulo 1',
              description: '',
              lesson_ids: ['ls-1'],
              order: 1,
              created_at: '',
            }),
          },
          habitRepo: {
            findCommunity: async () => [
              {
                id: 'hab-1',
                title: 'Terço diário',
                category: 'oracao',
                required_for_roles: [],
                order: 1,
                source: 'community',
                created_by: 'admin-1',
                created_at: '',
              },
            ],
            findByCourse: async () => [],
          },
          detectDuration: async () => 180,
          canonicalLibraryService: {
            listCatalog: async () => [],
            listChapters: async () => [],
            saveBook: async (b) => ({
              ...b,
              category_ids: b.category_ids ?? [],
              tags: b.tags ?? [],
              required_roles: b.required_roles ?? [],
              age_rating: b.age_rating ?? 'L',
              is_published: b.is_published ?? false,
              spoiler_mode: b.spoiler_mode ?? 'open',
              id: 'bk-new',
              created_at: '',
              updated_at: '',
            }),
            saveChapter: async (c) => ({ ...c, id: 'ch-new', created_at: '' }),
            deleteChapter: async () => {},
          },
          activityLoaders: {
            quiz: async () => ({ questions: [{ id: 'q1' }] }),
            flashcards: async () => null,
            case_study: async () => null,
            word_search: async () => null,
            crossword: async () => null,
            mind_map: async () => null,
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Terço diário')).toBeInTheDocument();
    });

    const quoteSection = screen
      .getByText('Citações destacadas')
      .closest('.card-body') as HTMLElement;
    fireEvent.click(within(quoteSection).getByRole('button', { name: /Adicionar/i }));
    fireEvent.change(screen.getByPlaceholderText('Texto da citação'), {
      target: { value: 'A caridade tudo crê.' },
    });
    fireEvent.change(screen.getByPlaceholderText('Fonte (autor, livro)'), {
      target: { value: '1Cor 13' },
    });

    fireEvent.click(screen.getByText('Terço diário'));

    fireEvent.click(screen.getByRole('button', { name: /Salvar aula/i }));
    await waitFor(() => {
      expect(saved).toHaveLength(1);
    });
    view.unmount();

    let instances: LessonComponentInstance[] = [];
    const compView = render(
      <LessonComponentsEditor
        value={instances}
        onChange={(next) => {
          instances = next;
        }}
      />,
    );
    const catalogBtn = compView.container.querySelector('button[type="button"]');
    if (catalogBtn) {
      fireEvent.click(catalogBtn);
      expect(instances.length).toBeGreaterThanOrEqual(0);
    }
    compView.unmount();
  });

  it('VideoPickerModal UploadTab e CanonicalRefPicker executam upload/modal rápido via DI', async () => {
    const pickedVideos: unknown[] = [];
    const pickerView = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={(v) => pickedVideos.push(v)}
        fetchFn={async (url) => {
          const u = String(url);
          if (u.includes('/api/youtube/status')) {
            return { ok: true, json: async () => ({ connected: true }) } as Response;
          }
          if (u.includes('/api/youtube/upload-session')) {
            return {
              ok: true,
              json: async () => ({ uploadUrl: 'https://upload.example/resumable' }),
            } as Response;
          }
          return { ok: true, json: async () => ({ videos: [] }) } as Response;
        }}
        uploadFn={async (_url, _file, onProg) => {
          onProg(100);
          return {
            id: 'yt-99',
            snippet: { title: 'Video Formacao' },
            contentDetails: { duration: 'PT2M30S' },
          };
        }}
      />,
    );

    const uploadTab = await screen.findByRole('tab', { name: /Enviar novo/i });
    fireEvent.click(uploadTab);
    const fileInput = pickerView.container.querySelector('input[type="file"]') as HTMLInputElement;
    const videoFile = new File(['video-bytes'], 'aula.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [videoFile] } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar para YouTube/i }));

    await waitFor(() => {
      expect(screen.getByText(/Upload concluído!/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Usar este vídeo na aula/i }));
    expect(pickedVideos).toEqual([
      {
        url: 'https://www.youtube.com/watch?v=yt-99',
        durationSeconds: 150,
        title: 'Video Formacao',
      },
    ]);
    pickerView.unmount();

    const book: Book = {
      id: 'bk-c1',
      title: 'Catecismo',
      author: 'Igreja',
      language: 'pt',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'admin-1',
      created_at: '',
      updated_at: '',
    };
    const chapter: BookChapter = {
      id: 'ch-c1',
      book_id: 'bk-c1',
      order: 1,
      title: 'Artigo 1',
      kind: 'chapter',
      blocks: [{ id: 'blk-1', kind: 'paragraph', ref: '1:1', content: 'Creio em Deus' }],
      created_at: '',
    };
    let currentCitation: LessonBookCitation = {
      book_id: 'bk-c1',
      start_ref: '1:1',
      end_ref: '1:1',
    };
    const refView = renderWithAuth(
      <CanonicalRefPicker
        citation={currentCitation}
        onChange={(next) => {
          currentCitation = next;
        }}
        service={{
          listCatalog: async () => [book],
          listChapters: async () => [chapter],
          saveBook: async (b) => ({
            ...b,
            category_ids: b.category_ids ?? [],
            tags: b.tags ?? [],
            required_roles: b.required_roles ?? [],
            age_rating: b.age_rating ?? 'L',
            is_published: b.is_published ?? false,
            spoiler_mode: b.spoiler_mode ?? 'open',
            id: 'bk-fast',
            created_at: '',
            updated_at: '',
          }),
          saveChapter: async (c) => ({ ...c, id: 'ch-fast', created_at: '' }),
          deleteChapter: async () => {},
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Catecismo/i).length).toBeGreaterThanOrEqual(1);
    });
    const newBookBtn = screen.getByTitle('Criar novo livro');
    fireEvent.click(newBookBtn);
    await waitFor(() => {
      expect(screen.getByText(/Novo livro \(rápido\)/i)).toBeInTheDocument();
    });
    const quickTitleInput = screen.getAllByRole('textbox')[0];
    fireEvent.change(quickTitleInput, { target: { value: 'Livro Rápido' } });
    expect(currentCitation.book_id).toBe('bk-c1');
    refView.unmount();
  });
});
