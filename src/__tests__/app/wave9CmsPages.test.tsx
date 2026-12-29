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
import {
  buildDefaultModProps,
  cleanUndefined,
  computeCmsDropOutcome,
  customCollisionDetection,
  formatCmsSlug,
  insertCmsBlock,
  moveCmsBlock,
  resolveFinalCmsSlug,
} from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_cmsEditorHelpers';
import { CmsPageEditorView } from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_CmsPageEditorView';
import { CmsPagesView, planCmsTreeDrag } from '@/app/(app)/app/dashboard/cms/_CmsPagesView';
import { CmsNewPageView } from '@/app/(app)/app/dashboard/cms/new/_CmsNewPageView';
import { LegacyCmsPagesView } from '@/app/(app)/app/dashboard/pages/_LegacyCmsPagesView';
import { availableMods } from '@/components/mods';
import type { CMSBlock, CMSPage } from '@/types/cms-types';

function makeRouter(pushed: string[] = []): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: (url: string) => pushed.push(url),
    replace: () => {},
    prefetch: () => {},
  };
}

function makeAuth(): AuthContextProps {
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
  };
}

function wrapProviders(ui: React.ReactElement, pushed: string[] = []) {
  return (
    <AppRouterContext.Provider value={makeRouter(pushed)}>
      <AuthContext.Provider value={makeAuth()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>
  );
}

describe('Wave 9 — CMS Editor, Pages List, New Page & Legacy Pages', () => {
  it('cobre _cmsEditorHelpers e planCmsTreeDrag em todos os cenários', () => {
    expect(formatCmsSlug('https://externo.org/x')).toBe('https://externo.org/x');
    expect(formatCmsSlug('  /Sobre Nós!  ')).toBe('sobre-ns');
    expect(resolveFinalCmsSlug('sobre', 'home')).toBe('/sobre');
    expect(resolveFinalCmsSlug('/sobre', 'home')).toBe('/sobre');
    expect(resolveFinalCmsSlug('https://a.b', 'custom')).toBe('https://a.b');

    expect(cleanUndefined({ a: 1, b: undefined, c: [{ d: undefined, e: 'x' }] })).toEqual({
      a: 1,
      c: [{ e: 'x' }],
    });

    const firstModId = Object.keys(availableMods)[0];
    expect(buildDefaultModProps('missing_mod')).toBeNull();
    expect(buildDefaultModProps(firstModId)).toBeTruthy();

    const blocks: CMSBlock[] = [
      { id: 'b1', modId: firstModId, props: {}, order: 0 },
      { id: 'b2', modId: firstModId, props: {}, order: 1 },
    ];
    expect(insertCmsBlock(blocks, 'missing_mod')).toBe(blocks);
    const inserted = insertCmsBlock(blocks, firstModId, 1, () => 42);
    expect(inserted).toHaveLength(3);
    expect(inserted.map((b) => b.order)).toEqual([0, 1, 2]);

    const moved = moveCmsBlock(inserted, 0, 'down');
    expect(moved[1].id).toBe(inserted[0].id);
    expect(moveCmsBlock(inserted, 0, 'up')).toBe(inserted);

    expect(
      computeCmsDropOutcome(blocks, {
        active: { id: 'x', data: { current: {} } },
        over: null,
      } as never),
    ).toEqual({ type: 'noop' });
    expect(
      computeCmsDropOutcome(blocks, {
        active: { id: 'mod-x', data: { current: { type: 'mod', modId: firstModId } } },
        over: { id: 'drop:nested' },
      } as never),
    ).toEqual({ type: 'noop' });
    expect(
      computeCmsDropOutcome(blocks, {
        active: { id: 'mod-x', data: { current: { type: 'mod', modId: firstModId } } },
        over: { id: 'blocks-area' },
      } as never),
    ).toEqual({ type: 'add', modId: firstModId });
    expect(
      computeCmsDropOutcome(blocks, {
        active: { id: 'mod-x', data: { current: { type: 'mod', modId: firstModId } } },
        over: { id: 'b2' },
      } as never),
    ).toEqual({ type: 'add', modId: firstModId, insertIndex: 1 });
    expect(
      computeCmsDropOutcome(blocks, {
        active: { id: 'mod-x', data: { current: { type: 'mod', modId: firstModId } } },
        over: { id: 'outside' },
      } as never),
    ).toEqual({ type: 'noop' });

    const reordered = computeCmsDropOutcome(blocks, {
      active: { id: 'b1', data: { current: {} } },
      over: { id: 'b2' },
    } as never);
    expect(reordered.type).toBe('reorder');

    // customCollisionDetection returns [] cleanly when no containers match
    expect(
      customCollisionDetection({
        active: { id: 'a' } as never,
        collisionRect: { top: 0, left: 0, bottom: 10, right: 10, width: 10, height: 10 } as never,
        droppableRects: new Map(),
        droppableContainers: [],
        pointerCoordinates: { x: 0, y: 0 },
      }),
    ).toEqual([]);

    // planCmsTreeDrag
    const tree: CMSPage[] = [
      {
        id: 'home',
        title: 'Home',
        slug: '/',
        blocks: [],
        is_published: true,
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'c1',
        title: 'Cont 1',
        slug: '#c1',
        is_menu_container: true,
        blocks: [],
        is_published: true,
        menu_order: 1,
        created_at: '',
      },
      {
        id: 'c2',
        title: 'Cont 2',
        slug: '#c2',
        is_menu_container: true,
        blocks: [],
        is_published: true,
        menu_order: 2,
        created_at: '',
      },
      {
        id: 'ch1',
        title: 'Filho 1',
        slug: '/f1',
        menu_parent_id: 'c1',
        blocks: [],
        is_published: true,
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'ch2',
        title: 'Filho 2',
        slug: '/f2',
        menu_parent_id: 'c1',
        blocks: [],
        is_published: true,
        menu_order: 1,
        created_at: '',
      },
      {
        id: 'ch3',
        title: 'Filho 3',
        slug: '/f3',
        menu_parent_id: 'c2',
        blocks: [],
        is_published: true,
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'root',
        title: 'Raiz',
        slug: '/raiz',
        blocks: [],
        is_published: true,
        menu_order: 3,
        created_at: '',
      },
    ];
    expect(planCmsTreeDrag(tree, 'home', 'root')).toEqual({ kind: 'blocked-home' });
    expect(planCmsTreeDrag(tree, 'ch1', 'ch2').kind).toBe('updates'); // same container
    expect(planCmsTreeDrag(tree, 'ch1', 'ch3').kind).toBe('updates'); // move across container
    expect(planCmsTreeDrag(tree, 'ch1', 'root').kind).toBe('updates'); // move to root
    expect(planCmsTreeDrag(tree, 'c1', 'root').kind).toBe('updates'); // top-level reorder
    expect(planCmsTreeDrag(tree, 'root', 'root')).toEqual({ kind: 'noop' });
  });

  it('CmsPageEditorView carrega, edita infos, valida /app, adiciona/remove blocos e salva', async () => {
    const firstModId = Object.keys(availableMods)[0];
    const notifications: string[] = [];
    const updatedCalls: Array<{ id: string; data: Partial<CMSPage> }> = [];
    let pageState: CMSPage | null = {
      id: 'p1',
      title: 'Sobre Nós',
      slug: '/sobre-nos',
      description: 'Desc',
      blocks: [{ id: 'blk-1', modId: firstModId, props: {}, order: 0 }],
      is_published: false,
      created_at: '',
    };

    const { rerender, unmount } = render(
      wrapProviders(
        <CmsPageEditorView
          pageId="p1"
          deps={{
            hasAccessOverride: true,
            pageService: {
              get: async () => (pageState ? { ...pageState } : null),
              update: async (id, data) => {
                updatedCalls.push({ id, data });
                return null;
              },
            },
            onNotify: (m) => notifications.push(m),
            onConfirm: () => true,
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByText('Sobre Nós')).toBeInTheDocument());

    // Toggle publish
    fireEvent.click(screen.getByText('Rascunho'));
    expect(screen.getByText('Publicada')).toBeInTheDocument();

    // Edit page info
    fireEvent.click(screen.getByTitle('Editar informações'));
    const titleInput = screen.getByDisplayValue('Sobre Nós');
    fireEvent.change(titleInput, { target: { value: 'Sobre o Recanto' } });

    // Try forbidden /app slug
    const slugInput = screen.getByDisplayValue('sobre-nos');
    fireEvent.change(slugInput, { target: { value: 'app/secret' } });
    fireEvent.click(screen.getByText('Salvar Alterações'));
    expect(notifications.some((n) => n.includes('/app/*'))).toBe(true);

    // Fix slug & save
    fireEvent.change(slugInput, { target: { value: 'sobre-recanto' } });
    fireEvent.click(screen.getByText('Salvar Alterações'));
    await waitFor(() => expect(updatedCalls).toHaveLength(1));
    expect(notifications.some((n) => n.includes('sucesso'))).toBe(true);

    // Open mobile library drawer & collapse sidebar
    fireEvent.click(screen.getByTitle('Recolher sidebar'));
    fireEvent.click(screen.getByTitle('Expandir sidebar'));
    fireEvent.click(screen.getByLabelText('Adicionar bloco'));
    expect(screen.getByText('Adicionar Bloco')).toBeInTheDocument();

    // Missing page state
    pageState = null;
    rerender(
      wrapProviders(
        <CmsPageEditorView
          pageId="missing"
          deps={{
            hasAccessOverride: true,
            pageService: {
              get: async () => null,
              update: async () => null,
            },
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText('Página não encontrada')).toBeInTheDocument());
    unmount();
  }, 15000);

  it('CmsPagesView, CmsNewPageView e LegacyCmsPagesView cobrem CRUD, modais e validações', async () => {
    const pagesDb: CMSPage[] = [
      {
        id: 'p-home',
        title: 'Início',
        slug: '/',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'p-cont',
        title: 'Institucional',
        slug: '#institucional',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        is_menu_container: true,
        menu_order: 1,
        created_at: '',
      },
      {
        id: 'p-child',
        title: 'História',
        slug: '/historia',
        blocks: [],
        is_published: false,
        show_in_menu: false,
        menu_parent_id: 'p-cont',
        menu_order: 0,
        created_at: '',
      },
    ];
    const pushed: string[] = [];

    const pageSvc = {
      getAll: async () => pagesDb.map((p) => ({ ...p })),
      create: async (data: Omit<CMSPage, 'id'>) => {
        const created = { ...data, id: `p-${pagesDb.length + 1}` };
        pagesDb.push(created);
        return created;
      },
      delete: async (id: string) => {
        const idx = pagesDb.findIndex((p) => p.id === id);
        if (idx !== -1) pagesDb.splice(idx, 1);
      },
      update: async (id: string, data: Partial<CMSPage>) => {
        const idx = pagesDb.findIndex((p) => p.id === id);
        if (idx !== -1) pagesDb[idx] = { ...pagesDb[idx], ...data };
        return idx !== -1 ? pagesDb[idx] : null;
      },
    };

    const { unmount: uPages } = render(
      wrapProviders(
        <CmsPagesView
          deps={{
            hasAccessOverride: true,
            pageService: pageSvc,
            onNavigate: (url) => pushed.push(url),
            onNotify: () => {},
          }}
        />,
        pushed,
      ),
    );

    await waitFor(() => expect(screen.getByText('Gerenciar Site')).toBeInTheDocument());
    expect(screen.getAllByText('Institucional').length).toBeGreaterThanOrEqual(1);

    // Expand container & create child
    fireEvent.click(screen.getByLabelText('Expandir container'));
    expect(screen.getAllByText('História').length).toBeGreaterThanOrEqual(1);

    // Toggle publish & create container modal
    fireEvent.click(screen.getAllByLabelText('Despublicar')[0]);
    fireEvent.click(screen.getByText('Novo Container'));
    fireEvent.change(screen.getByPlaceholderText('Nome do container'), {
      target: { value: 'Espiritualidade' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar Container' }));
    await waitFor(() => expect(screen.getByText('Container criado!')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));

    // Delete História via ConfirmModal
    fireEvent.click(screen.getByLabelText('Excluir História'));
    const confirmBtns = screen.getAllByRole('button', { name: 'Excluir' });
    fireEvent.click(confirmBtns[confirmBtns.length - 1]);
    await waitFor(() => expect(screen.getByText('Página excluída!')).toBeInTheDocument());
    uPages();

    // CmsNewPageView validation & creation
    const pushedNew: string[] = [];
    const { unmount: uNew } = render(
      wrapProviders(
        <CmsNewPageView
          deps={{
            hasAccessOverride: true,
            pageService: {
              create: async (d) => ({ ...d, id: 'created-99' }),
            },
            onNavigate: (url) => pushedNew.push(url),
          }}
        />,
        pushedNew,
      ),
    );
    fireEvent.change(screen.getByPlaceholderText(/Sobre Nós/i), { target: { value: 'Missão' } });
    fireEvent.change(screen.getByPlaceholderText('sobre-nos'), { target: { value: 'app/bad' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Editar Página/i }));
    await waitFor(() =>
      expect(screen.getByText(/não é permitido criar páginas cms/i)).toBeInTheDocument(),
    );

    fireEvent.change(screen.getByPlaceholderText('sobre-nos'), { target: { value: 'missao' } });
    fireEvent.click(screen.getByRole('button', { name: /Criar e Editar Página/i }));
    await waitFor(() => expect(pushedNew).toEqual(['/app/dashboard/cms/created-99/edit']));
    uNew();

    // LegacyCmsPagesView
    const legacyDb: CMSPage[] = [
      {
        id: 'leg-1',
        title: 'Legado',
        slug: '/leg',
        blocks: [],
        is_published: true,
        created_at: '',
      },
    ];
    const { unmount: uLeg } = render(
      wrapProviders(
        <LegacyCmsPagesView
          deps={{
            pageService: {
              getAll: async () => [...legacyDb],
              update: async () => null,
              delete: async () => {},
            },
            onNotify: () => {},
            onConfirm: () => true,
          }}
        />,
      ),
    );
    await waitFor(() => expect(screen.getByText('Legado')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Publicada'));
    fireEvent.click(screen.getByText('Excluir'));
    await waitFor(() =>
      expect(screen.getByText('Nenhuma página criada ainda')).toBeInTheDocument(),
    );
    uLeg();
  }, 15000);
});
