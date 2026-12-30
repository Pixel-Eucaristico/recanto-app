import React, { useState } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { AdminLibraryView } from '@/app/(app)/app/dashboard/admin/library/_AdminLibraryView';
import { useAdminLibraryPage } from '@/app/(app)/app/dashboard/admin/library/_useAdminLibraryPage';
import { CmsPagesView } from '@/app/(app)/app/dashboard/cms/_CmsPagesView';
import { PillarsEditor } from '@/components/cms-editor/PillarsEditor';
import { InfographicCardsEditor } from '@/components/cms-editor/InfographicCardsEditor';
import ModsLibrary from '@/components/cms-editor/ModsLibrary';
import DynamicModForm from '@/components/cms-editor/DynamicModForm';
import { TextImageAnimationEditor } from '@/components/cms-editor/TextImageAnimationEditor';
import { EvangelizationActionsVisualEditor } from '@/components/cms-editor/EvangelizationActionsVisualEditor';
import type { Book, BookChapter } from '@/domain/library/types';
import type { CMSPage, InfographicCard } from '@/types/cms-types';

const makeRouter = (): AppRouterInstance => ({
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: () => {},
  replace: () => {},
  prefetch: async () => {},
});

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-view',
    email: 'admin@recanto.org',
    name: 'Admin View',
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

describe('Wave 10B Booster — AdminLibraryView & CMS Visual Editors', () => {
  it('useAdminLibraryPage e AdminLibraryView cobrem list, form, chapters, chapter-edit e delete modals via DI', async () => {
    const book: Book = {
      id: 'b-lib-1',
      title: 'Subida do Monte',
      author: 'São João da Cruz',
      language: 'pt-BR',
      category_ids: [],
      tags: ['mística'],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u-view',
      created_at: '',
    };
    const chapter: BookChapter = {
      id: 'ch-lib-1',
      book_id: 'b-lib-1',
      order: 1,
      title: 'Noite Escura',
      kind: 'chapter',
      blocks: [],
      footnotes: [],
      created_at: '',
    };

    const synced: string[] = [];
    const { result, unmount: uPage } = renderHook(() =>
      useAdminLibraryPage({
        useBooksAdminHook: () => ({
          books: [book],
          loading: false,
          error: null,
          saving: false,
          save: async () => book,
          remove: async () => {},
          reload: async () => {},
        }),
        useLibraryCatalogHook: () => ({
          books: [book],
          allBooks: [book],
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
        }),
        useBookChaptersHook: () => ({
          chapters: [chapter],
          loading: false,
          error: null,
          saving: false,
          saveChapter: async () => chapter,
          deleteChapter: async () => {},
          reload: async () => {},
        }),
        syncGrants: async (id) => {
          synced.push(id);
        },
      }),
    );

    await act(async () => {
      await result.current.handleSaveBook({
        id: 'b-lib-1',
        title: 'Subida Revisada',
        subtitle: '',
        author: 'São João',
        language: 'pt-BR',
        description: '',
        cover_url: '',
        back_cover_url: '',
        category_ids: [],
        tags: 'mística, oração',
        isbn: '',
        edition: '',
        year: '1580',
        is_published: true,
        spoiler_mode: 'open',
        required_roles: [],
        age_rating: 'L',
        allowed_user_ids: ['u-2'],
        created_by: 'u-view',
      });
    });
    expect(synced).toEqual(['b-lib-1']);
    uPage();

    const rLib = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <AdminLibraryView
            deps={{
              renderForm: ({ onCancel }) => (
                <button type="button" onClick={onCancel}>
                  Cancelar Form
                </button>
              ),
              usePageHook: () => {
                const [view, setView] = useState<
                  'list' | 'form' | 'categories' | 'chapters' | 'chapter-edit'
                >('list');
                const [deleteBookTarget, setDeleteBookTarget] = useState<Book | null>(book);
                const [deleteChapterTarget, setDeleteChapterTarget] = useState<BookChapter | null>(
                  chapter,
                );
                return {
                  view,
                  setView,
                  activeBook: book,
                  setActiveBook: () => {},
                  activeChapter: chapter,
                  setActiveChapter: () => {},
                  deleteBookTarget,
                  setDeleteBookTarget,
                  deleteChapterTarget,
                  setDeleteChapterTarget,
                  books: [book],
                  loading: false,
                  error: null,
                  saving: false,
                  categories: [],
                  reload: async () => {},
                  chapters: [chapter],
                  loadingChapters: false,
                  savingChapter: false,
                  handleSaveBook: async () => {},
                  confirmDeleteBook: async () => {
                    setDeleteBookTarget(null);
                  },
                  handleSaveChapter: async () => {},
                  confirmDeleteChapter: async () => {
                    setDeleteChapterTarget(null);
                  },
                  backToList: () => setView('list'),
                  bookReferences: [],
                  bookCitationStyle: 'abnt',
                  handleUpdateBookReferences: async () => {},
                };
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    expect(screen.getByText('Remover livro')).toBeInTheDocument();
    expect(screen.getByText('Remover capítulo')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Novo livro|Adicionar livro/i }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Cancelar Form' })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar Form' }));
    rLib.unmount();
  }, 15000);

  it('PillarsEditor, InfographicCardsEditor, ModsLibrary, DynamicModForm, TextImageAnimationEditor e EvangelizationActionsVisualEditor cobrem edições visuais', async () => {
    let pillarsVal: React.ComponentProps<typeof PillarsEditor>['value'] = [
      {
        icon: 'Book',
        lottie: 'none',
        title: 'Pilar 1',
        description: 'Desc 1',
        iconColor: 'primary',
      },
    ];
    const rPil = render(
      <DndContext>
        <PillarsEditor
          value={pillarsVal}
          onChange={(v) => {
            pillarsVal = v;
          }}
        />
      </DndContext>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item/i }));
    expect(pillarsVal.length).toBeGreaterThanOrEqual(2);
    rPil.unmount();

    let cardsVal: InfographicCard[] = [
      { id: 'c1', title: 'Card 1', body: '<p>Oi</p>', imagePosition: 'float-start' },
    ];
    const rInfo = render(
      <InfographicCardsEditor
        value={cardsVal}
        onChange={(v) => {
          cardsVal = v;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Editar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Card/i }));
    expect(cardsVal.length).toBeGreaterThanOrEqual(2);
    rInfo.unmount();

    const addedMods: string[] = [];
    const rLib = render(<ModsLibrary onAddMod={(id) => addedMods.push(id)} disableDrag />);
    fireEvent.change(screen.getByPlaceholderText('Digite para buscar...'), {
      target: { value: 'Hero' },
    });
    const previewBtns = screen.getAllByTitle('Visualizar');
    fireEvent.click(previewBtns[0]);
    const addBtns = screen.getAllByTitle('Adicionar');
    fireEvent.click(addBtns[0]);
    expect(addedMods.length).toBeGreaterThanOrEqual(1);
    rLib.unmount();

    let dynVals: Record<string, unknown> = {
      variant: 'a',
      title: 'Oi',
      count: 2,
      enabled: false,
      summary: 'Resumo',
    };
    const rDyn = render(
      <DynamicModForm
        modId="Hero"
        propConfigs={[
          { name: 'variant', label: 'Variante', type: 'select', options: ['a', 'b'] },
          { name: 'title', label: 'Título', type: 'string' },
          { name: 'count', label: 'Contagem', type: 'number' },
          { name: 'enabled', label: 'Ativo', type: 'boolean' },
          { name: 'summary', label: 'Resumo', type: 'textarea' },
        ]}
        values={dynVals}
        onChange={(v) => {
          dynVals = v;
        }}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Oi'), { target: { value: 'Novo Título' } });
    fireEvent.change(screen.getByDisplayValue('2'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('checkbox'));
    expect(dynVals.title).toBe('Novo Título');
    rDyn.unmount();

    const rTxt = render(
      <TextImageAnimationEditor
        value={{
          title: 'Espiritualidade',
          titleColor: 'primary',
          paragraphs: ['<p>Parágrafo 1</p>', '<p>Parágrafo 2</p>'],
          image: '',
          imageAlt: '',
          lottieUrl: '',
          layout: 'text-left',
          animationDirection: 'left',
        }}
        onChange={() => {}}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Nossa Espiritualidade'), {
      target: { value: 'Carisma' },
    });
    rTxt.unmount();

    const rEv = render(
      <EvangelizationActionsVisualEditor
        value={{
          title: 'Ações',
          subtitle: 'Sub',
          actions: JSON.stringify([
            { title: 'Ação 1', description: 'D1', icon: 'Heart', audience: 'Jovens' },
          ]),
        }}
        onChange={() => {}}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Nossa Evangelização'), {
      target: { value: 'Missões' },
    });
    rEv.unmount();
  });

  it('CmsPagesView executa togglePublish, toggleMenu e exclusão via deps', async () => {
    const pagesDb: CMSPage[] = [
      {
        id: 'p-home',
        title: 'Início',
        slug: '/',
        is_published: true,
        show_in_menu: true,
        menu_order: 0,
        created_at: '',
        blocks: [],
      },
      {
        id: 'p-2',
        title: 'Sobre',
        slug: '/sobre',
        is_published: false,
        show_in_menu: false,
        menu_order: 1,
        created_at: '',
        blocks: [],
      },
    ];
    const updated: string[] = [];
    const notifications: string[] = [];
    const rPages = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <CmsPagesView
            deps={{
              hasAccessOverride: true,
              onNavigate: () => {},
              onNotify: (m) => notifications.push(m),
              pageService: {
                getAll: async () => pagesDb,
                create: async () => ({ ...pagesDb[1], id: 'p-3' }),
                update: async (id) => {
                  updated.push(id);
                  return pagesDb[1];
                },
                delete: async () => {},
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getAllByText('Sobre').length).toBeGreaterThanOrEqual(1));
    fireEvent.click(screen.getAllByRole('button', { name: 'Publicar' })[0]);
    await waitFor(() => expect(updated).toContain('p-2'));
    rPages.unmount();
  });
});
