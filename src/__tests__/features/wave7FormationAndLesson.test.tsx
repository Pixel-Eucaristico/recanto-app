import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { LessonForm } from '@/features/formation-admin/components/LessonForm';
import { VideoPickerModal } from '@/features/formation-admin/components/VideoPicker';
import { ActivityManager } from '@/features/formation-admin/components/ActivityManager';
import { LessonBookExcerpt } from '@/features/lesson/components/LessonBookExcerpt';
import { LessonTabs } from '@/features/lesson/components/LessonTabs';
import { useCaseStudyBuilder } from '@/features/lesson/activities/case-studies/components/CaseStudyBuilder/hooks/useCaseStudyBuilder';
import { useLessonPage } from '@/features/lesson/hooks/useLessonPage';
import type { FormationLesson, LessonProgress } from '@/domain/formation/types';
import type { Book, BookChapter, BookReadingProgress } from '@/domain/library/types';
import type { CaseStudy } from '@/domain/case-studies/types';

function makeAuth(): AuthContextProps {
  return {
    user: {
      id: 'u1',
      name: 'Formador',
      email: 'formador@test.com',
      role: 'admin',
      created_at: '2025-01-01T00:00:00Z',
    },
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
    dynamicPermissions: {},
    permissionsLoaded: true,
  };
}

const sampleLesson: FormationLesson = {
  id: 'les-1',
  module_id: 'mod-1',
  title: 'Oração Contemplativa',
  description: 'Descrição da aula',
  order: 1,
  video_url: 'https://youtu.be/dQw4w9WgXcQ',
  video_duration_seconds: 120,
  min_watch_percent: 80,
  unlock_after_hours: 0,
  requires_reflection: true,
  requires_quiz: true,
  requires_forum_post: true,
  forum_prompt: 'Partilhe sua experiência',
  requires_flashcards: true,
  requires_case_study: true,
  requires_word_search: true,
  requires_crossword: true,
  requires_mind_map: true,
  apostila_content: 'Texto base da apostila.',
  practical_activity: 'Reze 10 minutos hoje.',
  practical_required: true,
  practical_permanent: true,
  practical_deadline_days: 7,
  highlight_quotes: [{ text: 'Oração é trato de amizade.', source: 'Santa Teresa' }],
  book_citations: [{ book_id: 'b1', start_ref: '1:1', end_ref: '1:1', note: 'Leia com atenção' }],
  material_ids: [],
  components: [],
  created_at: '2025-01-01T00:00:00Z',
};

const sampleBook: Book = {
  id: 'b1',
  title: 'Livro da Vida',
  author: 'Santa Teresa',
  category_ids: [],
  tags: [],
  required_roles: [],
  age_rating: 'L',
  is_published: true,
  spoiler_mode: 'open',
  created_by: 'u1',
  created_at: '',
};

const sampleChapter: BookChapter = {
  id: 'ch1',
  book_id: 'b1',
  order: 1,
  title: 'Capítulo 1',
  kind: 'chapter',
  footnotes: [{ id: 'fn1', number: 1, anchor_block_id: '', content: 'Nota explicativa' }],
  blocks: [{ id: 'p1', kind: 'paragraph', content: 'Texto do livro[^1].', ref: '1:1' }],
  created_at: '',
};

describe('Wave 7 — Formation Admin & Lesson Components/Hooks', () => {
  it('LessonForm valida campos, alterna hábitos e submete payload completo via DI', async () => {
    const saved: unknown[] = [];
    let cancelled = false;

    const { unmount } = render(
      <AuthContext.Provider value={makeAuth()}>
        <LessonForm
          lesson={null}
          moduleId="mod-1"
          defaultOrder={2}
          saving={false}
          onCancel={() => {
            cancelled = true;
          }}
          onSave={async (payload) => {
            saved.push(payload);
          }}
          deps={{
            moduleRepo: {
              findById: async () => ({
                id: 'mod-1',
                track_id: 'trk-1',
                title: 'Módulo 1',
                description: '',
                lesson_ids: [],
                order: 0,
                created_at: '',
              }),
            },
            habitRepo: {
              findCommunity: async () => [
                {
                  id: 'h1',
                  title: 'Terço diário',
                  source: 'community',
                  frequency: 'daily',
                  order: 0,
                  created_by: 'u1',
                  created_at: '',
                } as never,
              ],
              findByCourse: async () => [],
            },
            detectDuration: async () => 180,
            canonicalLibraryService: {
              listCatalog: async () => [sampleBook],
              listChapters: async () => [sampleChapter],
              saveBook: async () => sampleBook,
              saveChapter: async () => sampleChapter,
              deleteChapter: async () => {},
            },
            activityLoaders: {
              quiz: async () => null,
              flashcards: async () => null,
              case_study: async () => null,
              word_search: async () => null,
              crossword: async () => null,
              mind_map: async () => null,
            },
          }}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Terço diário')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Terço diário'));

    fireEvent.change(screen.getByPlaceholderText(/A oração do coração/i), {
      target: { value: 'Aula Nova' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar aula/i }));
    await waitFor(() => expect(saved).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: /Voltar/i }));
    expect(cancelled).toBe(true);
    unmount();
  });

  it('VideoPickerModal renderiza estado conectado/desconectado, filtra vídeos e faz upload via DI', async () => {
    const picked: unknown[] = [];

    // 1) Desconectado
    const { unmount: u1 } = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={(v) => picked.push(v)}
        fetchFn={
          (async () => ({
            ok: true,
            json: async () => ({ connected: false }),
          })) as unknown as typeof fetch
        }
      />,
    );
    await waitFor(() => expect(screen.getByText(/YouTube não conectado/i)).toBeInTheDocument());
    u1();

    // 2) Conectado: lista vídeos, busca, seleciona + upload direto
    const fakeFetch: typeof fetch = (async (url: RequestInfo | URL) => {
      const s = String(url);
      if (s.includes('/api/youtube/status')) {
        return { ok: true, json: async () => ({ connected: true }) } as Response;
      }
      if (s.includes('/api/youtube/videos')) {
        return {
          ok: true,
          json: async () => ({
            videos: [
              {
                id: 'v1',
                title: 'Homilia Domingo',
                description: '',
                thumbnail: '',
                publishedAt: '',
                durationSeconds: 300,
                privacyStatus: 'unlisted',
                url: 'https://youtu.be/v1',
                embedUrl: '',
              },
              {
                id: 'v2',
                title: 'Catequese',
                description: '',
                thumbnail: '',
                publishedAt: '',
                durationSeconds: 3700,
                privacyStatus: 'public',
                url: 'https://youtu.be/v2',
                embedUrl: '',
              },
            ],
          }),
        } as Response;
      }
      if (s.includes('/api/youtube/upload-session')) {
        return { ok: true, json: async () => ({ uploadUrl: 'https://upload.yt/1' }) } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    }) as typeof fetch;

    const { unmount: u2 } = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={(v) => picked.push(v)}
        fetchFn={fakeFetch}
        uploadFn={async (_url, _file, onProgress) => {
          onProgress(100);
          return {
            id: 'yt-up-1',
            snippet: { title: 'Novo Vídeo' },
            contentDetails: { duration: 'PT2M5S' },
          };
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Homilia Domingo')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText(/Buscar por título/i), {
      target: { value: 'Cateq' },
    });
    expect(screen.queryByText('Homilia Domingo')).not.toBeInTheDocument();
    expect(screen.getByText('Catequese')).toBeInTheDocument();

    // Aba Enviar novo
    fireEvent.click(screen.getByRole('tab', { name: /Enviar novo/i }));
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const vidFile = new File(['abc'], 'video.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [vidFile] } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar para YouTube/i }));
    await waitFor(() => expect(screen.getByText(/Upload concluído!/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Usar este vídeo na aula/i }));
    expect(picked).toHaveLength(1);
    u2();
  });

  it('ActivityManager exibe status configurado, alterna obrigatório, abre picker e remove via DI', async () => {
    const patches: unknown[] = [];
    const { unmount } = render(
      <ActivityManager
        lessonId="les-1"
        createdBy="u1"
        flags={{
          requires_quiz: true,
          requires_flashcards: false,
          requires_case_study: false,
          requires_word_search: false,
          requires_crossword: false,
          requires_mind_map: true,
        }}
        order={['quiz', 'mind_map']}
        onChange={(p) => patches.push(p)}
        onOrderChange={() => {}}
        loaders={{
          quiz: async () => ({ questions: [{ id: 'q1' }] }),
          flashcards: async () => null,
          case_study: async () => null,
          word_search: async () => null,
          crossword: async () => null,
          mind_map: async () => ({ id: 'mm1' }),
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('1 perguntas')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Obrigatória/i }));
    expect(patches).toContainEqual({ requires_quiz: false });

    // Abre picker de atividades e fecha pelo backdrop
    fireEvent.click(screen.getByRole('button', { name: /Adicionar atividade/i }));
    const pickerTitle = screen.getByText('Escolher atividade');
    expect(pickerTitle).toBeInTheDocument();
    const pickerBackdrop = pickerTitle
      .closest('.modal')
      ?.querySelector('.modal-backdrop') as HTMLElement;
    fireEvent.click(pickerBackdrop);

    // Remover atividade com modal
    const removeBtns = screen.getAllByTitle('Remover atividade');
    fireEvent.click(removeBtns[0]);
    expect(screen.getByText(/Remover atividade\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Remover$/i }));
    expect(patches).toContainEqual({ requires_quiz: false });
    unmount();
  });

  it('LessonBookExcerpt e LessonTabs renderizam trecho, notas, abas e tela cheia via DI', async () => {
    let savedProg: BookReadingProgress | null = null;
    const excerptDeps = {
      library: {
        getBook: async () => sampleBook,
        listChapters: async () => [sampleChapter],
      },
      progressRepo: {
        get: async () => savedProg,
        upsert: async (p: Omit<BookReadingProgress, 'id'>) => {
          savedProg = { id: 'u1_b1', ...p };
          return savedProg;
        },
      },
      annotationsDeps: {
        highlightRepo: {
          findByUserAndBook: async () => [],
          add: async () => ({}) as never,
          remove: async () => {},
        },
        commentRepo: {
          findByUserAndBook: async () => [],
          add: async () => ({}) as never,
          update: async () => {},
          remove: async () => {},
        },
        progressRepo: {
          updateHighlightCount: async () => {},
          updateNotesCount: async () => {},
        },
      },
      tagRepo: {
        findByUserAndBook: async () => [],
        add: async () => ({}) as never,
        update: async () => {},
        remove: async () => {},
      },
    };

    const { unmount: uEx } = render(
      <AuthContext.Provider value={makeAuth()}>
        <LessonBookExcerpt
          citation={{ book_id: 'b1', start_ref: '1:1', end_ref: '1:1', note: 'Leia hoje' }}
          deps={excerptDeps}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Livro da Vida')).toBeInTheDocument());
    expect(screen.getByText('Leia hoje')).toBeInTheDocument();
    const fnMarker = document.querySelector('[data-fn-id="1"]') as HTMLElement;
    fireEvent.click(fnMarker);
    await waitFor(() => expect(screen.getByText('Nota explicativa')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    fireEvent.click(screen.getByRole('button', { name: /Marcar como lido/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^Lido$/i })).toBeInTheDocument(),
    );
    uEx();

    const { unmount: uTabs } = render(
      <AuthContext.Provider value={makeAuth()}>
        <LessonTabs
          lesson={sampleLesson}
          track={{ id: 't1', title: 'Trilha 1' }}
          module={{ id: 'm1', title: 'Módulo 1' }}
          userId="u1"
          userName="Formador"
          deps={{
            bookProgressRepo: excerptDeps.progressRepo,
            excerptDeps,
            quizService: {
              getShuffledForLesson: async () => null,
              getShuffled: async () => null,
              hasPassed: async () => false,
              hasAttempted: async () => false,
              getLatestResult: async () => null,
              submit: async () => ({}) as never,
            },
            flashcardService: {
              getDeckByLesson: async () => null,
              getDeck: async () => null,
              hasReviewed: async () => false,
              getLatestResult: async () => null,
              submitReview: async () => ({}) as never,
            },
            forumFeedService: {
              listByScope: async () => [],
              listAllAggregated: async () => [],
            },
          }}
        />
      </AuthContext.Provider>,
    );

    expect(screen.getByText(/Oração é trato de amizade/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Prática/i }));
    expect(screen.getByText(/Reze 10 minutos hoje/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Maximizar atividade/i }));
    expect(screen.getByRole('button', { name: /Fechar tela cheia/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });

    fireEvent.click(screen.getByRole('tab', { name: /Quiz/i }));
    await waitFor(() => expect(screen.getByText(/Quiz não configurado/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: /Flashcards/i }));
    await waitFor(() => expect(screen.getByText(/ainda não configurou/i)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('tab', { name: /Fórum/i }));
    await waitFor(() => expect(screen.getByText('Mural do formador')).toBeInTheDocument());
    uTabs();
  });

  it('useCaseStudyBuilder e useLessonPage gerenciam nós/escolhas e reconciliação em tempo real via DI', async () => {
    const savedCases: CaseStudy[] = [];
    const { result: csBuilder, unmount: uCs } = renderHook(() =>
      useCaseStudyBuilder({
        lessonId: 'les-1',
        createdBy: 'u1',
        service: {
          save: async (cs) => {
            const out = { ...cs, id: cs.id || 'cs-1' };
            savedCases.push(out);
            return out;
          },
        },
        onSaved: () => {},
      }),
    );

    act(() => {
      csBuilder.current.addNode();
    });
    const nodeIds = Object.keys(csBuilder.current.caseNodes);
    expect(nodeIds.length).toBeGreaterThanOrEqual(2);

    await act(async () => {
      await csBuilder.current.save();
    });
    expect(csBuilder.current.error).toBeTruthy();

    act(() => {
      csBuilder.current.setTitle('Estudo de Caso 1');
      for (const nid of nodeIds) {
        csBuilder.current.updateNode(nid, { text: `Texto ${nid}` });
      }
    });
    const startId = csBuilder.current.startNodeId;
    const choices = csBuilder.current.caseNodes[startId]?.choices ?? [];
    for (const ch of choices) {
      act(() => {
        csBuilder.current.updateChoice(startId, ch.id, { label: `Escolha ${ch.id}` });
      });
    }
    const extraId = nodeIds.find(
      (id) => id !== startId && !csBuilder.current.caseNodes[id]?.is_end,
    );
    if (extraId) {
      act(() => {
        csBuilder.current.onConnect({
          source: startId,
          target: extraId,
          sourceHandle: null,
          targetHandle: null,
        });
      });
      act(() => {
        csBuilder.current.updateNode(extraId, { is_end: true });
      });
    }
    await act(async () => {
      await csBuilder.current.save();
    });
    expect(savedCases).toHaveLength(1);
    uCs();

    let subCb: ((snap: LessonProgress | null) => void) | null = null;
    let reconcileCalls = 0;
    const progressObj: LessonProgress = {
      id: 'u1_les-1',
      user_id: 'u1',
      lesson_id: 'les-1',
      module_id: 'mod-1',
      track_id: 'trk-1',
      status: 'in_progress',
      video_watch_percent: 50,
      video_watch_seconds: 60,
      video_last_position_seconds: 60,
      reflection_submitted: false,
      quiz_passed: false,
      forum_post_made: false,
      created_at: '',
      updated_at: '',
    };

    const lpDeps = {
      pageService: {
        getLessonPage: async () =>
          ({
            track: {
              id: 'trk-1',
              title: 'T',
              description: '',
              type: 'formation',
              required_roles: [],
              module_ids: [],
              is_published: true,
              order: 0,
              created_at: '',
            } as never,
            module: {
              id: 'mod-1',
              track_id: 'trk-1',
              title: 'M',
              description: '',
              lesson_ids: [],
              order: 0,
              created_at: '',
            } as never,
            lesson: sampleLesson,
            progress: progressObj,
            unlock: { isUnlocked: true, blockedBy: [] },
          }) as never,
      },
      reconciler: {
        reconcile: async () => {
          reconcileCalls++;
          return { updated: reconcileCalls === 1, newStatus: 'in_progress' } as never;
        },
      },
      progressRepo: {
        subscribe: (_uid: string, _lid: string, cb: (snap: LessonProgress | null) => void) => {
          subCb = cb;
          return () => {
            subCb = null;
          };
        },
      },
    };

    const { result: lpHook, unmount: uLp } = renderHook(() =>
      useLessonPage('trk-1', 'les-1', 'u1', false, lpDeps),
    );

    await waitFor(() => expect(lpHook.current.loading).toBe(false));
    expect(lpHook.current.data?.lesson.id).toBe('les-1');

    await act(async () => {
      subCb?.(progressObj); // initial
      subCb?.({ ...progressObj, status: 'completed' });
      await lpHook.current.refreshProgress();
    });
    expect(reconcileCalls).toBeGreaterThanOrEqual(2);
    uLp();
  });
});
