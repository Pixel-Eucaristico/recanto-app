import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { CmsPageEditorView } from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_CmsPageEditorView';
import { MenuEditorView } from '@/app/(app)/app/dashboard/cms/menu/_MenuEditorView';
import { AdminFormationView } from '@/app/(app)/app/dashboard/admin/formation/_AdminFormationView';
import { RichTextEditor } from '@/shared/components/RichTextEditor';
import { LessonTabs } from '@/features/lesson/components/LessonTabs';
import type { CMSPage } from '@/types/cms-types';
import type { FormationLesson, FormationTrack } from '@/domain/formation/types';

const makeRouter = (): AppRouterInstance => ({
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: async () => true,
  replace: async () => true,
  prefetch: async () => {},
});

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-deep-v',
    email: 'admin@recanto.org',
    name: 'Admin Deep View',
    role: 'admin',
    created_at: '',
  },
  login: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: () => true,
  loading: false,
  dynamicPermissions: { admin: ['*'] },
  permissionsLoaded: true,
  authProviders: [],
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
};

describe('Wave 10B Deep Views & RichText Toolbar Booster', () => {
  it('RichTextEditor Toolbar executa formatações, cabeçalhos, alinhamento, listas e tabela', async () => {
    let insertedFn = 0;
    let pickedCitation = 0;
    const { unmount } = render(
      <RichTextEditor
        value={'# Introdução\n\nParágrafo inicial para edição.'}
        onChange={() => {}}
        onRequestFootnote={() => {
          insertedFn += 1;
          return insertedFn;
        }}
        onRequestCitation={() => '[^ref]'}
      />,
    );

    const titles = [
      'Negrito',
      'Itálico',
      'Riscado',
      'Título 1',
      'Título 2',
      'Título 3',
      'Alinhar à esquerda',
      'Centralizar',
      'Alinhar à direita',
      'Lista',
      'Lista numerada',
      'Citação',
      'Código',
      'Inserir nota de rodapé',
      'Citar referência da bibliografia',
      'Inserir tabela',
      'Desfazer',
      'Refazer',
    ];
    for (const t of titles) {
      const btn = screen.queryByTitle(t);
      if (btn) {
        fireEvent.click(btn);
        if (t === 'Citar referência da bibliografia') pickedCitation += 1;
      }
    }
    expect(insertedFn).toBe(1);
    expect(pickedCitation).toBe(1);
    unmount();
  });

  it('CmsPageEditorView alterna sidebar, adiciona mod, alterna publicação e salva via deps', async () => {
    let pageState: CMSPage = {
      id: 'pg-deep',
      title: 'Espiritualidade',
      slug: '/espiritualidade',
      is_published: false,
      show_in_menu: true,
      menu_order: 2,
      created_at: '',
      blocks: [{ id: 'b-1', modId: 'Hero', order: 0, props: { title: 'Oi' } }],
    };
    let saves = 0;
    const rEdit = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <CmsPageEditorView
            pageId="pg-deep"
            deps={{
              hasAccessOverride: true,
              onNotify: () => {},
              onConfirm: () => true,
              pageService: {
                get: async () => ({ ...pageState }),
                update: async (_id, data) => {
                  saves += 1;
                  pageState = { ...pageState, ...data };
                  return pageState;
                },
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() =>
      expect(screen.getAllByText(/Espiritualidade/i).length).toBeGreaterThanOrEqual(1),
    );
    fireEvent.click(screen.getByTitle('Recolher sidebar'));
    expect(screen.getByTitle('Expandir sidebar')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Expandir sidebar'));

    const addBtns = screen.getAllByTitle('Adicionar');
    fireEvent.click(addBtns[0]);
    fireEvent.click(screen.getByRole('button', { name: /Rascunho|Publicada/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    });
    expect(saves).toBeGreaterThanOrEqual(1);
    rEdit.unmount();
  }, 15000);

  it('MenuEditorView adiciona item, publica e salva alterações via deps', async () => {
    let menuCfg = {
      id: 'main',
      is_published: false,
      created_at: '',
      items: [{ id: 'm1', title: 'Início', url: '/', order: 0 }],
    };
    let savedCount = 0;
    const rMenu = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <MenuEditorView
            deps={{
              confirmFn: () => true,
              notifyFn: () => {},
              menuService: {
                get: async () => ({ ...menuCfg }),
                initializeFromDefault: async () => menuCfg,
                save: async (c) => {
                  savedCount += 1;
                  menuCfg = { ...menuCfg, ...c };
                  return menuCfg;
                },
                publish: async () => {
                  menuCfg = { ...menuCfg, is_published: true };
                },
                unpublish: async () => {
                  menuCfg = { ...menuCfg, is_published: false };
                },
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText(/Editor de Menu/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item de Menu/i }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    });
    expect(savedCount).toBe(1);
    rMenu.unmount();
  });

  it('AdminFormationView navega por track-form, track-types e confirm modals via deps', async () => {
    const track: FormationTrack = {
      id: 'tr-1',
      title: 'Trilha Inicial',
      description: 'Base',
      type: 'etapas',
      required_roles: [],
      module_ids: ['mod-1'],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };
    const rAf = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <AdminFormationView
            deps={{
              useTracksAdminHook: () => ({
                tracks: [track],
                loading: false,
                error: null,
                saving: false,
                save: async () => track,
                remove: async () => {},
                reload: async () => {},
                reorder: async () => {},
              }),
              useModulesAdminHook: () => ({
                modules: [],
                loading: false,
                error: null,
                saving: false,
                save: async () => ({}) as never,
                remove: async () => {},
                reload: async () => {},
              }),
              useLessonsAdminHook: () => ({
                lessons: [],
                loading: false,
                error: null,
                saving: false,
                save: async () => ({}) as never,
                remove: async () => {},
                reload: async () => {},
              }),
              syncGrantsFn: async () => {},
              renderTrackTypeManager: () => <div>Tipos de Trilha Mock</div>,
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    expect(screen.getByText('Trilha Inicial')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tipos/i }));
    expect(screen.getByText('Tipos de Trilha Mock')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Voltar para trilhas/i }));
    expect(screen.getByText('Trilha Inicial')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Módulos/i }));
    fireEvent.click(screen.getByRole('button', { name: /Voltar para trilhas/i }));
    fireEvent.click(screen.getByTitle('Remover'));
    expect(screen.getByText('Remover trilha')).toBeInTheDocument();
    const removeBtns = screen.getAllByRole('button', { name: 'Remover' });
    await act(async () => {
      fireEvent.click(removeBtns[removeBtns.length - 1]);
    });
    rAf.unmount();
  });

  it('LessonTabs alterna todas as abas de atividade e modo tela cheia via deps', async () => {
    const richLesson: FormationLesson = {
      id: 'les-all',
      title: 'Aula Completa Todas Abas',
      description: 'Desc',
      module_id: 'm1',
      order: 1,
      video_url: '',
      video_duration_seconds: 60,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: false,
      requires_quiz: true,
      quiz_id: 'qz-1',
      requires_flashcards: true,
      requires_case_study: true,
      requires_word_search: true,
      requires_crossword: true,
      requires_mind_map: true,
      requires_forum_post: true,
      forum_prompt: 'Compartilhe no fórum!',
      apostila_content: 'Texto apostila',
      material_ids: [],
      highlight_quotes: [],
      created_at: '',
    };

    const rLt = render(
      <AuthContext.Provider value={adminAuth}>
        <LessonTabs
          lesson={richLesson}
          track={{ id: 't1', title: 'Trilha 1' }}
          module={{ id: 'm1', title: 'Módulo 1' }}
          userId="u-deep-v"
          userName="Admin"
          deps={{
            quizService: {
              get: async () => null,
              getByLesson: async () => null,
              listAttempts: async () => [],
              submitAttempt: async () => ({}) as never,
            } as never,
            flashcardService: {
              getByLesson: async () => null,
              recordReview: async () => ({}) as never,
            } as never,
            caseStudyService: {
              getByLesson: async () => null,
              listRunsByLesson: async () => [],
            } as never,
            wordSearchService: {
              getByLesson: async () => null,
            } as never,
            crosswordService: {
              getByLesson: async () => null,
            } as never,
            mindMapService: {
              getTemplateByLesson: async () => null,
            } as never,
            forumFeedService: {
              listAllAggregated: async () => [],
              listByScope: async () => [],
            },
          }}
        />
      </AuthContext.Provider>,
    );

    const tabNames = ['Quiz', 'Flashcards', 'Caso', 'Caça-palavras', 'Cruzadas', 'Mapa mental'];
    for (const name of tabNames) {
      fireEvent.click(screen.getByRole('tab', { name }));
    }
    fireEvent.click(screen.getByLabelText('Maximizar atividade'));
    expect(screen.getByLabelText('Fechar tela cheia')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Fechar tela cheia'));
    fireEvent.click(screen.getByRole('tab', { name: 'Fórum' }));
    expect(screen.getByText('Mural do formador')).toBeInTheDocument();
    rLt.unmount();
  });
});
