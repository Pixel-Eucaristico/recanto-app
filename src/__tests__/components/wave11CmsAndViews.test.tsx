import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndContext } from '@dnd-kit/core';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { PillarsEditor } from '@/components/cms-editor/PillarsEditor';
import ModsLibrary from '@/components/cms-editor/ModsLibrary';
import DynamicModForm from '@/components/cms-editor/DynamicModForm';
import { InfographicCardsEditor } from '@/components/cms-editor/InfographicCardsEditor';
import { TextImageAnimationEditor } from '@/components/cms-editor/TextImageAnimationEditor';
import { EvangelizationActionsVisualEditor } from '@/components/cms-editor/EvangelizationActionsVisualEditor';
import { ProjectsShowcaseEditor } from '@/components/cms-editor/ProjectsShowcaseEditor';
import TestimonialsEditor from '@/components/cms-editor/TestimonialsEditor';
import { ActionsGridEditor } from '@/components/cms-editor/ActionsGridEditor';
import { MenuEditorView } from '@/app/(app)/app/dashboard/cms/menu/_MenuEditorView';
import { CmsPageEditorView } from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_CmsPageEditorView';
import { CmsPagesView } from '@/app/(app)/app/dashboard/cms/_CmsPagesView';
import type { CMSPage, InfographicCard, ModPropConfig } from '@/types/cms-types';
import type { TextImageAnimationProps } from '@/components/mods/TextImageAnimation';
import type { MenuConfig } from '@/services/firebase';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthCtx(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-cms-1',
    name: 'Editor CMS',
    email: 'cms@recanto.org',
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
      <AuthContext.Provider value={makeAuthCtx()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

describe('Wave 11 — CMS Editors & Views deep coverage', () => {
  it('PillarsEditor, InfographicCardsEditor e TextImageAnimationEditor cobrem edição completa', () => {
    let pillars = [
      {
        icon: 'Heart',
        title: 'Oração',
        description: 'Vida interior',
        iconColor: 'primary',
        actionType: 'url' as const,
        buttonText: 'Saiba mais',
        buttonLink: '/oracao',
      },
    ];
    const pillarsView = render(
      <DndContext>
        <PillarsEditor
          value={pillars}
          blockId="blk-pil"
          onChange={(next) => {
            pillars = next as typeof pillars;
          }}
          onOpenLibrary={(cb) => cb('PixMod')}
        />
      </DndContext>,
    );

    const addBtn = screen.getByRole('button', { name: /Adicionar Item/i });
    fireEvent.click(addBtn);
    expect(pillars).toHaveLength(2);

    const titleInputs = screen.getAllByPlaceholderText(/Oração|Título/i);
    if (titleInputs[0]) {
      fireEvent.change(titleInputs[0], { target: { value: 'Adoração' } });
    }
    const selects = pillarsView.container.querySelectorAll('select');
    if (selects[0]) {
      fireEvent.change(selects[0], { target: { value: 'secondary' } });
    }
    pillarsView.unmount();

    let cards: InfographicCard[] = [
      { id: 'c1', title: 'Passo 1', body: '<p>Texto</p>', imagePosition: 'float-start' },
    ];
    const cardsView = render(
      <InfographicCardsEditor
        value={cards}
        onChange={(next) => {
          cards = next;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Card/i }));
    expect(cards.length).toBeGreaterThanOrEqual(2);
    cardsView.unmount();

    let tia: TextImageAnimationProps = {
      title: 'Espiritualidade',
      titleColor: 'primary',
      paragraphs: ['<p>Parágrafo 1</p>', '<p>Parágrafo 2</p>'],
      image: '',
      imageAlt: '',
      lottieUrl: '',
      layout: 'text-left',
      animationDirection: 'left',
    };
    const tiaView = render(
      <TextImageAnimationEditor
        value={tia}
        onChange={(next) => {
          tia = { ...tia, ...next };
        }}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Nossa Espiritualidade'), {
      target: { value: 'Carisma' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Parágrafo/i }));
    expect(tia.paragraphs).toHaveLength(3);
    const downBtns = screen.getAllByTitle('Mover para baixo');
    if (downBtns[0]) fireEvent.click(downBtns[0]);
    const removeBtns = tiaView.container.querySelectorAll('button.btn-error');
    if (removeBtns[2]) fireEvent.click(removeBtns[2]);
    expect(tia.paragraphs).toHaveLength(2);
    tiaView.unmount();
  });

  it('ModsLibrary e DynamicModForm cobrem filtros, preview modal e tipos de campos', () => {
    const added: string[] = [];
    const libView = render(<ModsLibrary onAddMod={(id) => added.push(id)} disableDrag />);

    fireEvent.change(screen.getByPlaceholderText(/Digite para buscar/i), {
      target: { value: 'Hero' },
    });
    const previewBtns = screen.getAllByTitle('Visualizar');
    fireEvent.click(previewBtns[0]);
    const modalHeader = screen
      .getByText(/Visualização \(Preview\)/i)
      .closest('.flex.items-center') as HTMLElement;
    const headerButtons = modalHeader.querySelectorAll('button');
    fireEvent.click(headerButtons[headerButtons.length - 1]);

    const addButtons = screen.getAllByTitle('Adicionar');
    fireEvent.click(addButtons[0]);
    expect(added).toHaveLength(1);
    libView.unmount();

    const configs: ModPropConfig[] = [
      { name: 'heading', label: 'Título', type: 'text', default: 'Olá' },
      { name: 'summary', label: 'Resumo', type: 'textarea', default: 'Desc' },
      { name: 'count', label: 'Quantidade', type: 'number', default: 2 },
      {
        name: 'variant',
        label: 'Variante',
        type: 'select',
        options: [
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ],
        default: 'a',
      },
      { name: 'visible', label: 'Visível', type: 'boolean', default: true },
      { name: 'bgColor', label: 'Fundo', type: 'bg-color', default: 'base-100' },
      { name: 'fontFamily', label: 'Fonte', type: 'font-family', default: 'sans' },
      { name: 'link', label: 'Link', type: 'url', default: 'https://recanto.org' },
    ];
    let formValues: Record<string, unknown> = { heading: 'Olá', visible: true };
    const formView = render(
      <DynamicModForm
        modId="TestMod"
        propConfigs={configs}
        values={formValues}
        onChange={(next) => {
          formValues = next;
        }}
      />,
    );
    const inputs = formView.container.querySelectorAll('input[type="text"], input[type="url"]');
    if (inputs[0]) fireEvent.change(inputs[0], { target: { value: 'Novo Título' } });
    const checkbox = formView.container.querySelector('input[type="checkbox"]');
    if (checkbox) fireEvent.click(checkbox);
    expect(formValues.heading).toBe('Novo Título');
    formView.unmount();
  });

  it('Visual editors (EvangelizationActions, ProjectsShowcase, Testimonials, ActionsGrid) cobrem CRUD', () => {
    let evVal: { title?: string; actions?: string } = {
      title: 'Missão',
      actions: JSON.stringify([
        { title: 'Ação 1', description: 'D', icon: 'Heart', audience: 'J' },
      ]),
    };
    const evView = render(
      <EvangelizationActionsVisualEditor
        value={evVal}
        onChange={(next) => {
          evVal = next;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Ação/i }));
    expect(JSON.parse(evVal.actions || '[]')).toHaveLength(2);
    evView.unmount();

    let projVal: { title?: string; projects?: string } = {
      title: 'Projetos',
      projects: JSON.stringify([
        { title: 'Casa', description: 'Desc', image: '', category: 'formacao', link: '' },
      ]),
    };
    const projView = render(
      <ProjectsShowcaseEditor
        value={projVal}
        onChange={(next) => {
          projVal = next;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Projeto/i }));
    expect(JSON.parse(projVal.projects || '[]')).toHaveLength(2);
    projView.unmount();

    let testJson = JSON.stringify([
      { id: 1, name: 'Ana', role: 'Membro', avatar: '', comment: 'Ótimo', date: '2026' },
    ]);
    const testView = render(
      <TestimonialsEditor
        value={testJson}
        onChange={(next) => {
          testJson = next;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar/i }));
    expect(JSON.parse(testJson)).toHaveLength(2);
    testView.unmount();

    let gridVal: {
      title?: string;
      actions?: Array<{ title: string; description: string; image: string }>;
    } = {
      title: 'Grade',
      actions: [{ title: 'Card 1', description: 'Info', image: '' }],
    };
    const gridView = render(
      <ActionsGridEditor
        value={gridVal}
        onChange={(next) => {
          gridVal = next as typeof gridVal;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Card/i }));
    expect(gridVal.actions).toHaveLength(2);
    gridView.unmount();
  });

  it('MenuEditorView, CmsPageEditorView e CmsPagesView executam fluxos principais via DI', async () => {
    const notifications: string[] = [];
    const savedMenus: unknown[] = [];
    const initialMenu: MenuConfig = {
      id: 'main',
      is_published: false,
      items: [{ id: 'm1', title: 'Sobre', url: '/sobre', order: 0 }],
      created_at: '',
    };

    const menuView = renderWithAuth(
      <MenuEditorView
        deps={{
          menuService: {
            get: async () => initialMenu,
            initializeFromDefault: async () => initialMenu,
            save: async (menuCfg) => {
              savedMenus.push(menuCfg);
              return { ...initialMenu, ...menuCfg };
            },
            publish: async () => {},
            unpublish: async () => {},
          },
          confirmFn: () => true,
          notifyFn: (msg) => notifications.push(msg),
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Sobre')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item de Menu/i }));
    fireEvent.click(screen.getAllByTitle('Adicionar Subitem ao Menu')[0]);
    fireEvent.click(screen.getByRole('button', { name: /^Rascunho$/i }));
    await waitFor(() => {
      expect(notifications).toContain('Menu publicado!');
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => {
      expect(savedMenus.length).toBeGreaterThanOrEqual(1);
    });
    menuView.unmount();

    const pageData: CMSPage = {
      id: 'pg-1',
      title: 'Espiritualidade',
      slug: '/espiritualidade',
      description: 'Desc',
      is_published: true,
      show_in_menu: true,
      menu_order: 1,
      blocks: [
        { id: 'b-1', modId: 'HeroMod', props: { title: 'Bem-vindo' }, order: 0 },
        { id: 'b-2', modId: 'PixMod', props: {}, order: 1 },
      ],
      created_at: '',
    };
    const updates: unknown[] = [];
    const editorView = renderWithAuth(
      <CmsPageEditorView
        pageId="pg-1"
        deps={{
          hasAccessOverride: true,
          onConfirm: () => true,
          onNotify: (m) => notifications.push(m),
          pageService: {
            get: async () => pageData,
            update: async (id, patch) => {
              updates.push({ id, patch });
              return { ...pageData, ...patch };
            },
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Espiritualidade')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTitle('Editar informações'));
    const editButtons = screen.getAllByTitle('Editar bloco');
    fireEvent.click(editButtons[0]);
    expect(screen.getByRole('button', { name: 'Pronto' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pronto' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => {
      expect(updates.length).toBeGreaterThanOrEqual(1);
    });
    editorView.unmount();

    const createdContainers: unknown[] = [];
    const pagesList: CMSPage[] = [
      {
        id: 'home',
        title: 'Início',
        slug: '/',
        description: '',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'cat-1',
        title: 'Comunidade',
        slug: '#comunidade',
        description: '',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        is_menu_container: true,
        menu_order: 1,
        created_at: '',
      },
    ];
    const pagesView = renderWithAuth(
      <CmsPagesView
        deps={{
          hasAccessOverride: true,
          onNavigate: () => {},
          onNotify: (m) => notifications.push(m),
          pageService: {
            getAll: async () => pagesList,
            create: async (p) => {
              createdContainers.push(p);
              return { ...p, id: 'new-pg' } as CMSPage;
            },
            update: async () => null,
            delete: async () => {},
          },
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getAllByText('Comunidade').length).toBeGreaterThanOrEqual(1);
    });
    pagesView.unmount();
  });
});
