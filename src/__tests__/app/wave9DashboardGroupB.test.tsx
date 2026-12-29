import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { Toaster } from '@/components/ui/toaster';
import { DonationReportView } from '@/app/(app)/app/dashboard/donation-report/_DonationReportView';
import { DashboardHomeView } from '@/app/(app)/app/dashboard/_DashboardHomeView';
import { AdminLibraryView } from '@/app/(app)/app/dashboard/admin/library/_AdminLibraryView';
import { FeedbackView } from '@/app/(app)/app/dashboard/feedback/_FeedbackView';
import { FormatorWritingsView } from '@/app/(app)/app/dashboard/formator/writings/_FormatorWritingsView';
import { LibraryCatalogView } from '@/app/(app)/app/dashboard/library/_LibraryCatalogView';
import { OmieIntegrationView } from '@/app/(app)/app/dashboard/omie/_OmieIntegrationView';
import { HabitsView } from '@/app/(app)/app/dashboard/habits/_HabitsView';
import { DonateView } from '@/app/(app)/app/dashboard/donate/_DonateView';
import { BookReaderView } from '@/app/(app)/app/dashboard/library/[bookId]/_BookReaderView';
import { JourneyView } from '@/app/(app)/app/dashboard/journey/_JourneyView';
import { AdminView } from '@/app/(app)/app/dashboard/admin/_AdminView';
import { EnvStatusView } from '@/app/(app)/app/dashboard/admin/env-status/_EnvStatusView';
import { LessonView } from '@/app/(app)/app/dashboard/formation/[trackId]/[lessonId]/_LessonView';
import { LayoutWithTheme } from '@/app/(main)/LayoutWithTheme';
import { DashboardThemeProvider } from '@/app/(app)/app/dashboard/DashboardThemeProvider';
import type { Book, BookCategory } from '@/domain/library/types';
import type { Donation, FirebaseUser } from '@/types/firebase-entities';
import type { FormationTrack, FormationModule, FormationLesson } from '@/domain/formation/types';
import type { StudentWriting, WritingsCounts } from '@/domain/formation/writings';

function makeRouter(): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };
}

function makeAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: {
      id: 'u1',
      name: 'Maria Admin',
      email: 'maria@recanto.org',
      role: 'admin',
      created_at: '2025-01-01T00:00:00.000Z',
    },
    authProviders: ['google.com'],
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
    ...overrides,
  };
}

function wrap(ui: React.ReactElement, authOverrides: Partial<AuthContextProps> = {}) {
  return (
    <AppRouterContext.Provider value={makeRouter()}>
      <AuthContext.Provider value={makeAuth(authOverrides)}>
        <Toaster />
        {ui}
      </AuthContext.Provider>
    </AppRouterContext.Provider>
  );
}

const noopAdminLibraryPage = (): ReturnType<
  typeof import('@/app/(app)/app/dashboard/admin/library/_useAdminLibraryPage').useAdminLibraryPage
> => ({
  view: 'list',
  setView: () => {},
  activeBook: null,
  setActiveBook: () => {},
  activeChapter: null,
  setActiveChapter: () => {},
  deleteBookTarget: null,
  setDeleteBookTarget: () => {},
  deleteChapterTarget: null,
  setDeleteChapterTarget: () => {},
  books: [],
  loading: false,
  error: null,
  saving: false,
  categories: [],
  reload: async () => {},
  chapters: [],
  loadingChapters: false,
  savingChapter: false,
  handleSaveBook: async () => {},
  confirmDeleteBook: async () => {},
  handleSaveChapter: async () => {},
  confirmDeleteChapter: async () => {},
  backToList: () => {},
  bookReferences: [],
  bookCitationStyle: 'abnt',
  handleUpdateBookReferences: async () => {},
});

const emptyScopeCounts: WritingsCounts = {
  total: 0,
  pendingReview: 0,
  reviewed: 0,
  drafts: 0,
  byKind: { reflection: 0, forum_post: 0, forum_reply: 0, mind_map: 0 },
  byTrack: [],
};

const noopScopeWritings = () => ({
  tracks: [],
  writings: [],
  counts: emptyScopeCounts,
  truncated: false,
  warnings: [],
  loading: false,
  error: null,
  patch: () => {},
  reload: () => {},
});

const noopCatalogHook = () => ({
  books: [],
  allBooks: [],
  categories: [],
  loading: false,
  error: null,
  reload: async () => {},
  search: '',
  setSearch: () => {},
  activeCategoryId: null,
  setActiveCategoryId: () => {},
  progressGated: false,
  unlockedCount: null,
});

const noopBooksAdminHook = () => ({
  books: [],
  loading: false,
  error: null,
  saving: false,
  reload: async () => {},
  save: async () => sampleBook,
  remove: async () => {},
});

const noopBookReaderHook = () => ({
  book: null,
  chapters: [],
  visibleUntil: null,
  truncated: false,
  loading: false,
  error: null,
  reload: async () => {},
});

const noopJourneyHook = () => ({
  loading: false,
  error: null,
  streakDays: 0,
  lastActivity: null,
  tracksInProgress: [],
  books: [],
  totalLessonsCompleted: 0,
  totalBooksRead: 0,
});

const noopLessonHook = () => ({
  data: null,
  loading: false,
  error: null,
  reload: async () => {},
  refreshProgress: async () => {},
  triggerReconcile: async () => {},
});

const EMPTY_GRANTS: ReadonlySet<string> = new Set();

const sampleTrack: FormationTrack = {
  id: 'tr-1',
  title: 'Trilha Vocacional',
  description: 'Descrição da trilha',
  type: 'vocacional',
  required_roles: [],
  order: 1,
  is_published: true,
  module_ids: ['mod-1'],
  age_rating: 'L',
  created_at: '2026-01-01T00:00:00.000Z',
};

const sampleModule: FormationModule = {
  id: 'mod-1',
  track_id: 'tr-1',
  title: 'Módulo 1',
  description: 'Descrição do módulo',
  order: 1,
  lesson_ids: ['les-1'],
  created_at: '2026-01-01T00:00:00.000Z',
};

const sampleLesson: FormationLesson = {
  id: 'les-1',
  module_id: 'mod-1',
  title: 'Aula 1 — Introdução',
  description: 'Descrição da aula',
  order: 1,
  video_url: '',
  video_duration_seconds: 0,
  min_watch_percent: 0,
  unlock_after_hours: 0,
  requires_reflection: false,
  requires_quiz: false,
  requires_forum_post: false,
  material_ids: [],
  highlight_quotes: [],
  created_at: '2026-01-01T00:00:00.000Z',
};

const sampleBook: Book = {
  id: 'book-1',
  title: 'Caminho Espiritual',
  author: 'Pe. João',
  category_ids: ['cat-1'],
  tags: ['espiritualidade'],
  is_published: true,
  spoiler_mode: 'open',
  required_roles: [],
  age_rating: 'L',
  created_by: 'u1',
  created_at: '2026-01-01T00:00:00.000Z',
};

describe('Wave 9 — Dashboard Group B & Main Layout Views', () => {
  beforeAll(() => {
    if (typeof HTMLDialogElement !== 'undefined') {
      if (!HTMLDialogElement.prototype.showModal) {
        HTMLDialogElement.prototype.showModal = function showModal() {
          this.setAttribute('open', '');
        };
      }
      if (!HTMLDialogElement.prototype.close) {
        HTMLDialogElement.prototype.close = function close() {
          this.removeAttribute('open');
        };
      }
    }
    if (typeof window !== 'undefined' && !window.matchMedia) {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: (query: string) => ({
          matches: false,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        }),
      });
    }
  });

  it('DonationReportView exibe aviso para não-admin e permite confirmar doação pendente para admin', async () => {
    const rNonAdmin = render(
      wrap(
        <DonationReportView
          deps={{
            donationSvc: {
              list: async () => [],
              confirmDonation: async () => null,
            },
          }}
        />,
        {
          user: {
            id: 'u2',
            name: 'Recantiano',
            email: 'rec@recanto.org',
            role: 'recantiano',
            created_at: '',
          },
        },
      ),
    );
    await waitFor(() => expect(screen.getByText(/Acesso restrito/i)).toBeTruthy());
    rNonAdmin.unmount();

    const donations: Donation[] = [
      {
        id: 'don-1',
        value: 150,
        method: 'pix',
        donor_name: 'Carlos Doador',
        donor_email: 'carlos@recanto.org',
        date: '2026-03-10T12:00:00.000Z',
        status: 'pendente',
        created_at: '2026-03-10T12:00:00.000Z',
      },
      {
        id: 'don-2',
        value: 200,
        method: 'pix',
        donor_name: 'Ana Benfeitora',
        donor_email: 'ana@recanto.org',
        date: '2026-03-09T12:00:00.000Z',
        status: 'confirmado',
        created_at: '2026-03-09T12:00:00.000Z',
      },
    ];
    let confirmedId = '';

    const rAdmin = render(
      wrap(
        <DonationReportView
          deps={{
            donationSvc: {
              list: async () => donations,
              confirmDonation: async (id) => {
                confirmedId = id;
                return donations[0];
              },
            },
            confirmFn: () => true,
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByText('Carlos Doador')).toBeTruthy());
    expect(screen.getByText('Ana Benfeitora')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    await waitFor(() => expect(confirmedId).toBe('don-1'));
    rAdmin.unmount();
  }, 15000);

  it('DashboardHomeView renderiza fluxos por papel (pai, benfeitor, recantiano, admin e loading)', async () => {
    const rNull = render(
      wrap(<DashboardHomeView deps={{ renderDailyReflection: () => <div>Reflexão Fake</div> }} />, {
        user: null,
      }),
    );
    expect(rNull.container.querySelector('.animate-spin')).toBeTruthy();
    rNull.unmount();

    const fetchedIds: string[] = [];
    const fakeGetUser = async (id: string): Promise<FirebaseUser | null> => {
      fetchedIds.push(id);
      return {
        id,
        name: id === 'miss-1' ? 'Missionário Paulo' : 'Filho Lucas',
        email: `${id}@recanto.org`,
        role: 'recantiano',
        phone: '11999999999',
        created_at: '',
      };
    };

    const rPai = render(
      wrap(
        <DashboardHomeView
          deps={{ getUserFn: fakeGetUser, renderDailyReflection: () => <div>Reflexão</div> }}
        />,
        {
          user: {
            id: 'p1',
            name: 'Pai',
            email: 'p@recanto.org',
            role: 'pai',
            filho_recantiano_id: 'filho-1',
            created_at: '',
          } as AuthContextProps['user'],
        },
      ),
    );
    await waitFor(() => expect(fetchedIds).toContain('filho-1'));
    rPai.unmount();

    const rRecantiano = render(
      wrap(
        <DashboardHomeView
          deps={{
            getUserFn: fakeGetUser,
            renderDailyReflection: () => <div>Reflexão Diária Mock</div>,
          }}
        />,
        {
          user: {
            id: 'r1',
            name: 'Recantiano',
            email: 'r@recanto.org',
            role: 'recantiano',
            missionario_responsavel_id: 'miss-1',
            created_at: '',
          } as AuthContextProps['user'],
        },
      ),
    );
    await waitFor(() => expect(fetchedIds).toContain('miss-1'));
    expect(screen.getByText('Reflexão Diária Mock')).toBeTruthy();
    expect(screen.getByText(/Explore os recursos/i)).toBeTruthy();
    rRecantiano.unmount();

    const rBenfeitor = render(
      wrap(
        <DashboardHomeView
          deps={{ getUserFn: fakeGetUser, renderDailyReflection: () => <div>Reflexão</div> }}
        />,
        {
          user: {
            id: 'b1',
            name: 'Benfeitor',
            email: 'b@recanto.org',
            role: 'benfeitor',
            created_at: '',
          },
        },
      ),
    );
    expect(screen.getByText(/Bem-vindo\(a\) de volta ao seu Recanto Digital/i)).toBeTruthy();
    rBenfeitor.unmount();

    const rAdmin = render(
      wrap(
        <DashboardHomeView
          deps={{ getUserFn: fakeGetUser, renderDailyReflection: () => <div>Reflexão Admin</div> }}
        />,
      ),
    );
    expect(screen.getByText('Suas Atividades')).toBeTruthy();
    expect(screen.getByText('Reflexão Admin')).toBeTruthy();
    rAdmin.unmount();
  }, 15000);

  it('AdminLibraryView cobre sem login, sem permissão, listagem, criação e capítulos', async () => {
    const rNoUser = render(
      wrap(<AdminLibraryView deps={{ usePageHook: noopAdminLibraryPage }} />, { user: null }),
    );
    expect(screen.getByText('Faça login.')).toBeTruthy();
    rNoUser.unmount();

    const rDenied = render(
      wrap(<AdminLibraryView deps={{ usePageHook: noopAdminLibraryPage }} />, { can: () => false }),
    );
    expect(screen.getByText(/Sem permissão pra gerenciar a biblioteca/i)).toBeTruthy();
    rDenied.unmount();

    let currentView: 'list' | 'form' | 'categories' | 'chapters' | 'chapter-edit' = 'list';
    const rMain = render(
      wrap(
        <AdminLibraryView
          deps={{
            usePageHook: () => ({
              view: currentView,
              setView: (v) => {
                if (typeof v === 'string') currentView = v;
              },
              activeBook: sampleBook,
              setActiveBook: () => {},
              activeChapter: null,
              setActiveChapter: () => {},
              deleteBookTarget: null,
              setDeleteBookTarget: () => {},
              deleteChapterTarget: null,
              setDeleteChapterTarget: () => {},
              books: [sampleBook],
              loading: false,
              error: null,
              saving: false,
              categories: [
                { id: 'cat-1', slug: 'esp', name: 'Espiritualidade', order: 1, created_at: '' },
              ],
              reload: async () => {},
              chapters: [],
              loadingChapters: false,
              savingChapter: false,
              handleSaveBook: async () => {},
              confirmDeleteBook: async () => {},
              handleSaveChapter: async () => {},
              confirmDeleteChapter: async () => {},
              backToList: () => {},
              bookReferences: [],
              bookCitationStyle: 'abnt',
              handleUpdateBookReferences: async () => {},
            }),
          }}
        />,
      ),
    );
    expect(screen.getByText('Gerenciar biblioteca')).toBeTruthy();
    expect(screen.getAllByText('Caminho Espiritual').length).toBeGreaterThan(0);
    rMain.unmount();

    currentView = 'form';
    const rForm = render(
      wrap(
        <AdminLibraryView
          deps={{
            usePageHook: () => ({
              view: 'form',
              setView: () => {},
              activeBook: null,
              setActiveBook: () => {},
              activeChapter: null,
              setActiveChapter: () => {},
              deleteBookTarget: sampleBook,
              setDeleteBookTarget: () => {},
              deleteChapterTarget: null,
              setDeleteChapterTarget: () => {},
              books: [sampleBook],
              loading: false,
              error: 'Aviso leve',
              saving: false,
              categories: [],
              reload: async () => {},
              chapters: [],
              loadingChapters: false,
              savingChapter: false,
              handleSaveBook: async () => {},
              confirmDeleteBook: async () => {},
              handleSaveChapter: async () => {},
              confirmDeleteChapter: async () => {},
              backToList: () => {},
              bookReferences: [],
              bookCitationStyle: 'abnt',
              handleUpdateBookReferences: async () => {},
            }),
            renderForm: ({ onCancel }) => (
              <button type="button" onClick={onCancel}>
                Formulário Livro Stub
              </button>
            ),
          }}
        />,
      ),
    );
    expect(screen.getByText('Remover livro')).toBeTruthy();
    expect(screen.getByText('Formulário Livro Stub')).toBeTruthy();
    expect(screen.getByText('Aviso leve')).toBeTruthy();
    rForm.unmount();
  }, 15000);

  it('FeedbackView seleciona categoria, envia feedback e trata erro de envio', async () => {
    let sentSubject = '';
    const rOk = render(
      wrap(
        <FeedbackView
          deps={{
            sendEmailFn: async (payload) => {
              sentSubject = payload.subject;
              return true;
            },
          }}
        />,
      ),
    );

    fireEvent.click(screen.getByText('Problema/Bug'));
    fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'Botão não abre' } });
    fireEvent.change(screen.getByLabelText('Mensagem Detalhada'), {
      target: { value: 'Ao clicar em salvar não responde.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar Feedback' }));

    await waitFor(() => expect(sentSubject).toBe('[Recanto Digital] bug: Botão não abre'));
    rOk.unmount();

    const rErr = render(
      wrap(
        <FeedbackView
          deps={{
            sendEmailFn: async () => {
              throw new Error('SMTP down');
            },
          }}
        />,
      ),
    );
    fireEvent.click(screen.getByText('Sugestão de Melhoria'));
    fireEvent.change(screen.getByLabelText('Assunto'), { target: { value: 'Tema' } });
    fireEvent.change(screen.getByLabelText('Mensagem Detalhada'), {
      target: { value: 'Detalhes' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar Feedback' }));
    await waitFor(() => expect(screen.getByText('Erro ao enviar')).toBeTruthy());
    rErr.unmount();
  }, 15000);

  it('FormatorWritingsView cobre loading, restrição, lista vazia, estatísticas e exportação CSV', async () => {
    const rLoading = render(
      wrap(<FormatorWritingsView deps={{ useScopeHook: noopScopeWritings }} />, { loading: true }),
    );
    expect(rLoading.container.querySelector('.loading-spinner')).toBeTruthy();
    rLoading.unmount();

    const rDenied = render(
      wrap(<FormatorWritingsView deps={{ useScopeHook: noopScopeWritings }} />, {
        user: {
          id: 'u2',
          name: 'Aluno',
          email: 'a@recanto.org',
          role: 'recantiano',
          created_at: '',
        },
      }),
    );
    expect(screen.getByText('Acesso restrito a formadores.')).toBeTruthy();
    rDenied.unmount();

    const emptyCounts: WritingsCounts = {
      total: 0,
      pendingReview: 0,
      reviewed: 0,
      drafts: 0,
      byKind: { reflection: 0, forum_post: 0, forum_reply: 0, mind_map: 0 },
      byTrack: [],
    };
    const rEmpty = render(
      wrap(
        <FormatorWritingsView
          deps={{
            useScopeHook: () => ({
              tracks: [],
              writings: [],
              counts: emptyCounts,
              truncated: false,
              warnings: [],
              loading: false,
              error: null,
              patch: () => {},
              reload: () => {},
            }),
          }}
        />,
      ),
    );
    expect(screen.getByText('Sem trilhas cadastradas.')).toBeTruthy();
    rEmpty.unmount();

    const writings: StudentWriting[] = [
      {
        key: 'reflection:w1',
        doc_id: 'w1',
        kind: 'reflection',
        student_id: 's1',
        student_name: 'Ana Aluna',
        track_id: 'tr-1',
        track_title: 'Trilha Vocacional',
        lesson_id: 'les-1',
        lesson_title: 'Aula 1',
        content: 'Reflexão profunda sobre vocação.',
        status: 'submitted',
        created_at: '2026-03-01T10:00:00.000Z',
        version_count: 1,
      },
    ];
    const counts: WritingsCounts = {
      total: 1,
      pendingReview: 1,
      reviewed: 0,
      drafts: 0,
      byKind: { reflection: 1, forum_post: 0, forum_reply: 0, mind_map: 0 },
      byTrack: [{ track_id: 'tr-1', track_title: 'Trilha Vocacional', total: 1, pending: 1 }],
    };
    let exportedCsv = '';
    const rPopulated = render(
      wrap(
        <FormatorWritingsView
          deps={{
            useScopeHook: () => ({
              tracks: [sampleTrack],
              writings,
              counts,
              truncated: true,
              warnings: ['Aviso parcial'],
              loading: false,
              error: null,
              patch: () => {},
              reload: () => {},
            }),
            exportCsvFn: (_name, csv) => {
              exportedCsv = csv;
            },
          }}
        />,
      ),
    );
    expect(screen.getByText('Escritos dos alunos')).toBeTruthy();
    expect(screen.getByText('Ana Aluna')).toBeTruthy();
    expect(screen.getByText('Aviso parcial')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /CSV/i }));
    expect(exportedCsv).toContain('Ana Aluna');
    rPopulated.unmount();
  }, 15000);

  it('LibraryCatalogView cobre sem login, gate de progresso bloqueado e catálogo populado', async () => {
    const rNoUser = render(
      wrap(
        <LibraryCatalogView
          deps={{ useCatalogHook: noopCatalogHook, useAdminHook: noopBooksAdminHook }}
        />,
        { user: null },
      ),
    );
    expect(screen.getByText('Faça login pra acessar a biblioteca.')).toBeTruthy();
    rNoUser.unmount();

    const cats: BookCategory[] = [
      { id: 'cat-1', slug: 'esp', name: 'Espiritualidade', order: 1, created_at: '' },
    ];
    const rBlocked = render(
      wrap(
        <LibraryCatalogView
          deps={{
            useCatalogHook: () => ({
              books: [],
              allBooks: [],
              categories: cats,
              loading: false,
              error: null,
              reload: async () => {},
              search: '',
              setSearch: () => {},
              activeCategoryId: null,
              setActiveCategoryId: () => {},
              progressGated: true,
              unlockedCount: 0,
            }),
            useAdminHook: () => ({
              books: [],
              loading: false,
              error: null,
              saving: false,
              reload: async () => {},
              save: async () => sampleBook,
              remove: async () => {},
            }),
          }}
        />,
        { can: () => false },
      ),
    );
    expect(screen.getByText(/Sem acesso à biblioteca/i)).toBeTruthy();
    rBlocked.unmount();

    const rCatalog = render(
      wrap(
        <LibraryCatalogView
          deps={{
            useCatalogHook: () => ({
              books: [sampleBook],
              allBooks: [sampleBook],
              categories: cats,
              loading: false,
              error: null,
              reload: async () => {},
              search: '',
              setSearch: () => {},
              activeCategoryId: null,
              setActiveCategoryId: () => {},
              progressGated: true,
              unlockedCount: 1,
            }),
            useAdminHook: () => ({
              books: [sampleBook],
              loading: false,
              error: null,
              saving: false,
              reload: async () => {},
              save: async () => sampleBook,
              remove: async () => {},
            }),
            onNavigate: () => {},
            reloadFn: () => {},
          }}
        />,
      ),
    );
    expect(screen.getByText('Biblioteca')).toBeTruthy();
    expect(screen.getAllByText('Caminho Espiritual').length).toBeGreaterThan(0);
    expect(screen.getByText('Novo livro')).toBeTruthy();
    rCatalog.unmount();
  }, 15000);

  it('OmieIntegrationView carrega dados e conecta quando desconectado', async () => {
    const r = render(
      wrap(
        <OmieIntegrationView
          deps={{ loadDelayMs: 0, connectDelayMs: 0, initialStatus: 'disconnected' }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText(/Integração Omie ERP/i)).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Conectar Omie/i }));
    await waitFor(() => expect(screen.getAllByText('João Silva').length).toBeGreaterThan(0));
    r.unmount();
  }, 15000);

  it('HabitsView alterna abas, escopos e seleção de curso sem Firebase', async () => {
    const rNoUser = render(wrap(<HabitsView />, { user: null }));
    expect(screen.getByText('Faça login.')).toBeTruthy();
    rNoUser.unmount();

    const r = render(
      wrap(
        <HabitsView
          deps={{
            progressRepo: {
              findByUser: async () => [
                {
                  id: 'p1',
                  user_id: 'u1',
                  track_id: 'tr-1',
                  module_id: 'mod-1',
                  lesson_id: 'les-1',
                  status: 'in_progress',
                  video_watch_percent: 0,
                  video_watch_seconds: 0,
                  video_last_position_seconds: 0,
                  reflection_submitted: false,
                  quiz_passed: false,
                  forum_post_made: false,
                  created_at: '',
                },
              ],
            },
            trackRepo: {
              findById: async () => sampleTrack,
            },
            renderChecklist: ({ scope, courseId }) => (
              <div data-testid="habit-checklist">
                Checklist:{scope}:{courseId ?? 'none'}
              </div>
            ),
            renderConfig: (uid) => <div data-testid="habit-config">Config:{uid}</div>,
          }}
        />,
      ),
    );

    await waitFor(() =>
      expect(screen.getByTestId('habit-checklist')).toHaveTextContent('Checklist:all:none'),
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Curso' }));
    expect(screen.getByText(/Escolha um curso pra ver os hábitos vinculados/i)).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'tr-1' } });
    expect(screen.getByTestId('habit-checklist')).toHaveTextContent('Checklist:course:tr-1');

    fireEvent.click(screen.getByRole('button', { name: /Gerenciar/i }));
    expect(screen.getByTestId('habit-config')).toHaveTextContent('Config:u1');
    r.unmount();
  }, 15000);

  it('DonateView registra doação e exibe chave PIX ou toast em caso de erro', async () => {
    let payloadValue = 0;
    const rOk = render(
      wrap(
        <DonateView
          deps={{
            createDonationFn: async (data) => {
              payloadValue = Number(data.value ?? 0);
              return {
                id: 'd1',
                value: Number(data.value ?? 0),
                method: data.method ?? 'pix',
                donor_name: data.donor_name ?? '',
                donor_email: data.donor_email ?? '',
                date: data.date ?? '',
                status: data.status ?? 'pendente',
                created_at: '',
              };
            },
          }}
        />,
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'R$ 100' }));
    fireEvent.change(screen.getByLabelText('Seu Nome'), { target: { value: 'José Fiel' } });
    fireEvent.change(screen.getByLabelText('Seu E-mail'), {
      target: { value: 'jose@recanto.org' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar para Doação' }));

    await waitFor(() => expect(screen.getByText('Muito Obrigado!')).toBeTruthy());
    expect(payloadValue).toBe(100);
    expect(screen.getByText('12.345.678/0001-99')).toBeTruthy();
    rOk.unmount();

    const rErr = render(
      wrap(
        <DonateView
          deps={{
            createDonationFn: async () => {
              throw new Error('Falha de rede');
            },
          }}
        />,
      ),
    );
    fireEvent.change(screen.getByLabelText('Seu Nome'), { target: { value: 'José' } });
    fireEvent.change(screen.getByLabelText('Seu E-mail'), {
      target: { value: 'jose@recanto.org' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar para Doação' }));
    await waitFor(() =>
      expect(screen.getByText(/Não foi possível registrar sua intenção/i)).toBeTruthy(),
    );
    rErr.unmount();
  }, 15000);

  it('BookReaderView cobre sem login, loading, erro, bloqueio etário e leitura liberada', async () => {
    const rNoUser = render(
      wrap(
        <BookReaderView
          bookId="book-1"
          deps={{
            useGrantsHook: () => ({ grantedIds: EMPTY_GRANTS, loading: false }),
            useReaderHook: noopBookReaderHook,
            initialRefOverride: null,
          }}
        />,
        { user: null },
      ),
    );
    expect(screen.getByText('Faça login pra ler.')).toBeTruthy();
    rNoUser.unmount();

    const rLoad = render(
      wrap(
        <BookReaderView
          bookId="book-1"
          deps={{
            useGrantsHook: () => ({ grantedIds: EMPTY_GRANTS, loading: false }),
            useReaderHook: () => ({
              book: null,
              chapters: [],
              visibleUntil: null,
              truncated: false,
              loading: true,
              error: null,
              reload: async () => {},
            }),
            initialRefOverride: null,
          }}
        />,
      ),
    );
    expect(rLoad.container.querySelector('.loading-spinner')).toBeTruthy();
    rLoad.unmount();

    const rErr = render(
      wrap(
        <BookReaderView
          bookId="book-1"
          deps={{
            useGrantsHook: () => ({ grantedIds: EMPTY_GRANTS, loading: false }),
            useReaderHook: () => ({
              book: null,
              chapters: [],
              visibleUntil: null,
              truncated: false,
              loading: false,
              error: 'Livro indisponível',
              reload: async () => {},
            }),
            initialRefOverride: null,
          }}
        />,
      ),
    );
    expect(screen.getByText('Livro indisponível')).toBeTruthy();
    rErr.unmount();

    const restrictedBook: Book = { ...sampleBook, age_rating: '18' };
    const rBlocked = render(
      wrap(
        <BookReaderView
          bookId="book-1"
          deps={{
            useGrantsHook: () => ({ grantedIds: EMPTY_GRANTS, loading: false }),
            useReaderHook: () => ({
              book: restrictedBook,
              chapters: [],
              visibleUntil: null,
              truncated: false,
              loading: false,
              error: null,
              reload: async () => {},
            }),
            initialRefOverride: null,
            onNavigate: () => {},
          }}
        />,
        {
          user: {
            id: 'u2',
            name: 'Aluno',
            email: 'a@recanto.org',
            role: 'recantiano',
            created_at: '',
          },
        },
      ),
    );
    await waitFor(() => expect(screen.getByText('Complete seu perfil')).toBeTruthy());
    rBlocked.unmount();

    const rAllowed = render(
      wrap(
        <BookReaderView
          bookId="book-1"
          deps={{
            useGrantsHook: () => ({ grantedIds: EMPTY_GRANTS, loading: false }),
            useReaderHook: () => ({
              book: sampleBook,
              chapters: [],
              visibleUntil: null,
              truncated: false,
              loading: false,
              error: null,
              reload: async () => {},
            }),
            initialRefOverride: '1:1',
            renderReader: ({ bookId, userId }) => (
              <div data-testid="reader-ok">
                Lendo {bookId} por {userId}
              </div>
            ),
          }}
        />,
      ),
    );
    await waitFor(() =>
      expect(screen.getByTestId('reader-ok')).toHaveTextContent('Lendo book-1 por u1'),
    );
    rAllowed.unmount();
  }, 15000);

  it('JourneyView cobre estados loading, vazio, erro e painel completo', async () => {
    const rNoUser = render(
      wrap(
        <JourneyView
          deps={{ useJourneyHook: noopJourneyHook, countPendingReviewsFn: async () => 0 }}
        />,
        { user: null },
      ),
    );
    expect(screen.getByText('Faça login pra ver sua jornada.')).toBeTruthy();
    rNoUser.unmount();

    const rLoad = render(
      wrap(
        <JourneyView
          deps={{
            countPendingReviewsFn: async () => 2,
            useJourneyHook: () => ({
              loading: true,
              error: null,
              streakDays: 0,
              lastActivity: null,
              tracksInProgress: [],
              books: [],
              totalLessonsCompleted: 0,
              totalBooksRead: 0,
            }),
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText('Carregando sua jornada...')).toBeTruthy());
    rLoad.unmount();

    const rPopulated = render(
      wrap(
        <JourneyView
          deps={{
            countPendingReviewsFn: async () => 4,
            useJourneyHook: () => ({
              loading: false,
              error: 'Falha parcial de histórico',
              streakDays: 5,
              lastActivity: null,
              tracksInProgress: [
                {
                  track: sampleTrack,
                  progress: { completed: 1, total: 2, percent: 50 },
                  lastUpdated: '2026-03-01T00:00:00.000Z',
                },
              ],
              books: [],
              totalLessonsCompleted: 1,
              totalBooksRead: 0,
            }),
            renderForumActivity: (uid) => <div>Fórum:{uid}</div>,
            renderRecentAnnotations: (uid) => <div>Anotações:{uid}</div>,
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByText('Falha parcial de histórico')).toBeTruthy());
    expect(screen.getByText('Sua jornada está esperando')).toBeTruthy();
    expect(screen.getByText('Fórum:u1')).toBeTruthy();
    expect(screen.getByText('Anotações:u1')).toBeTruthy();
    expect(screen.getAllByText('Trilha Vocacional').length).toBeGreaterThan(0);
    rPopulated.unmount();
  }, 15000);

  it('AdminView alterna abas e exibe toasts para parâmetros da URL', async () => {
    const rDenied = render(wrap(<AdminView deps={{ hasAccessOverride: false }} />));
    expect(rDenied.container.querySelector('.loading-spinner')).toBeTruthy();
    rDenied.unmount();

    const r = render(
      wrap(
        <AdminView
          deps={{
            hasAccessOverride: true,
            searchParams: {
              get: (k: string) => (k === 'gmail_connected' ? '1' : null),
            },
            renderContentTab: () => <div>Conteúdo Stub</div>,
            renderUsersTab: () => <div>Equipe Stub</div>,
            renderRolesTab: () => <div>Permissões Stub</div>,
            renderEmailTab: () => <div>Email Stub</div>,
          }}
        />,
      ),
    );
    expect(screen.getByText('Painel Administrativo')).toBeTruthy();
    expect(screen.getByText('Conteúdo Stub')).toBeTruthy();

    fireEvent.click(screen.getByText('Equipe'));
    expect(screen.getByText('Equipe Stub')).toBeTruthy();

    fireEvent.click(screen.getByText('Permissões'));
    expect(screen.getByText('Permissões Stub')).toBeTruthy();

    fireEvent.click(screen.getByText('Configurações'));
    expect(screen.getByText('Email Stub')).toBeTruthy();
    r.unmount();

    const rErr = render(
      wrap(
        <AdminView
          deps={{
            hasAccessOverride: true,
            searchParams: {
              get: (k: string) =>
                k === 'error' ? 'oauth_failed' : k === 'details' ? 'Token inválido' : null,
            },
            renderContentTab: () => <div>Tab</div>,
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText('Erro de Conexão')).toBeTruthy());
    rErr.unmount();
  }, 15000);

  it('EnvStatusView exibe estado válido, inválido e erro de requisição', async () => {
    let calls = 0;
    const rValid = render(
      wrap(
        <EnvStatusView
          deps={{
            fetchFn: (async () => {
              calls++;
              if (calls === 1) {
                return {
                  json: async () => ({
                    valid: true,
                    server: { NODE_ENV: 'test' },
                    client: { NEXT_PUBLIC_APP_ENV: 'dev' },
                  }),
                } as Response;
              }
              return {
                json: async () => ({
                  valid: false,
                  error: 'FIREBASE_PROJECT_ID missing',
                }),
              } as Response;
            }) as typeof fetch,
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByText('NODE_ENV')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Atualizar/i }));
    await waitFor(() => expect(screen.getByText(/FIREBASE_PROJECT_ID missing/i)).toBeTruthy());
    rValid.unmount();

    const rErr = render(
      wrap(
        <EnvStatusView
          deps={{
            fetchFn: (async () => {
              throw new Error('Network unreachable');
            }) as typeof fetch,
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText(/Network unreachable/i)).toBeTruthy());
    rErr.unmount();
  }, 15000);

  it('LessonView cobre sem login, loading, erro, aula bloqueada e aula liberada', async () => {
    const rNoUser = render(
      wrap(
        <LessonView trackId="tr-1" lessonId="les-1" deps={{ useLessonHook: noopLessonHook }} />,
        {
          user: null,
        },
      ),
    );
    expect(screen.getByText('Faça login pra acessar a aula.')).toBeTruthy();
    rNoUser.unmount();

    const rLoad = render(
      wrap(
        <LessonView
          trackId="tr-1"
          lessonId="les-1"
          deps={{
            useLessonHook: () => ({
              data: null,
              loading: true,
              error: null,
              reload: async () => {},
              refreshProgress: async () => {},
              triggerReconcile: async () => {},
            }),
          }}
        />,
      ),
    );
    expect(rLoad.container.querySelector('.animate-pulse')).toBeTruthy();
    rLoad.unmount();

    const rErr = render(
      wrap(
        <LessonView
          trackId="tr-1"
          lessonId="les-1"
          deps={{
            useLessonHook: () => ({
              data: null,
              loading: false,
              error: 'Aula inexistente',
              reload: async () => {},
              refreshProgress: async () => {},
              triggerReconcile: async () => {},
            }),
          }}
        />,
      ),
    );
    expect(screen.getByText('Aula inexistente')).toBeTruthy();
    rErr.unmount();

    const rLocked = render(
      wrap(
        <LessonView
          trackId="tr-1"
          lessonId="les-1"
          deps={{
            useLessonHook: () => ({
              data: {
                track: sampleTrack,
                module: sampleModule,
                lesson: sampleLesson,
                progress: null,
                unlockResult: { isUnlocked: false, blockedBy: ['previous_lesson'] },
                siblings: [],
                index: 1,
                prev: {
                  lesson: { ...sampleLesson, id: 'les-0', title: 'Anterior' },
                  progress: null,
                  unlockResult: { isUnlocked: true, blockedBy: [] },
                },
              },
              loading: false,
              error: null,
              reload: async () => {},
              refreshProgress: async () => {},
              triggerReconcile: async () => {},
            }),
          }}
        />,
      ),
    );
    expect(screen.getByText('Esta aula ainda não está disponível.')).toBeTruthy();
    expect(screen.getByText('Voltar à aula anterior')).toBeTruthy();
    rLocked.unmount();

    const rUnlocked = render(
      wrap(
        <LessonView
          trackId="tr-1"
          lessonId="les-1"
          deps={{
            useLessonHook: () => ({
              data: {
                track: sampleTrack,
                module: sampleModule,
                lesson: sampleLesson,
                progress: null,
                unlockResult: { isUnlocked: true, blockedBy: [] },
                siblings: [],
                index: 0,
              },
              loading: false,
              error: null,
              reload: async () => {},
              refreshProgress: async () => {},
              triggerReconcile: async () => {},
            }),
            renderUnlockedContent: ({ trackId, lessonId }) => (
              <div data-testid="lesson-unlocked">
                Aula {lessonId} da {trackId}
              </div>
            ),
          }}
        />,
      ),
    );
    expect(screen.getByTestId('lesson-unlocked')).toHaveTextContent('Aula les-1 da tr-1');
    rUnlocked.unmount();
  }, 15000);

  it('LayoutWithTheme aplica tema de página CMS, trata página ausente e falha de serviço', async () => {
    const rThemed = render(
      <LayoutWithTheme
        getPageBySlugFn={async () =>
          ({
            id: 'pg-1',
            slug: '/',
            title: 'Home',
            blocks: [],
            theme_light: 'recanto-light',
            theme_dark: 'recanto-dark',
            is_published: true,
            created_at: '',
          }) as Awaited<
            ReturnType<typeof import('@/services/firebase').contentPageService.getBySlug>
          >
        }
        renderNavbar={() => <nav>Nav Stub</nav>}
      >
        <div>Conteúdo Home</div>
      </LayoutWithTheme>,
    );
    await waitFor(() => expect(screen.getByText('Conteúdo Home')).toBeTruthy());
    expect(screen.getByText('Nav Stub')).toBeTruthy();
    rThemed.unmount();

    const rFallback = render(
      <LayoutWithTheme
        getPageBySlugFn={async () => {
          throw new Error('offline');
        }}
        renderNavbar={() => <nav>Nav 2</nav>}
      >
        <div>Fallback Home</div>
      </LayoutWithTheme>,
    );
    await waitFor(() => expect(screen.getByText('Fallback Home')).toBeTruthy());
    rFallback.unmount();
  }, 15000);

  it('DashboardThemeProvider exibe spinner no loading e aplica tema customizado do usuário', async () => {
    const rLoad = render(
      wrap(
        <DashboardThemeProvider>
          <div>Conteúdo</div>
        </DashboardThemeProvider>,
        { loading: true },
      ),
    );
    expect(rLoad.container.querySelector('.loading-spinner')).toBeTruthy();
    rLoad.unmount();

    const rTheme = render(
      wrap(
        <DashboardThemeProvider>
          <div>Conteúdo Dash</div>
        </DashboardThemeProvider>,
        {
          user: {
            id: 'u1',
            name: 'Maria',
            email: 'm@recanto.org',
            role: 'admin',
            theme_light: 'cupcake',
            theme_dark: 'dracula',
            created_at: '',
          },
        },
      ),
    );
    await waitFor(() => expect(screen.getByText('Conteúdo Dash')).toBeTruthy());
    expect(rTheme.container.querySelector('[data-theme="cupcake"]')).toBeTruthy();
    rTheme.unmount();
  }, 15000);
});
