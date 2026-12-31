import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { CmsPageEditorView } from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_CmsPageEditorView';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { CMSPage } from '@/types/cms-types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthContext(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'cms-editor-wave14-admin',
    name: 'Admin CMS Editor Onda 14',
    email: 'cms-editor14@recanto.org',
    role: 'admin',
    features: ['*'],
    created_at: '2026-12-30T00:00:00.000Z',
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
  };
}

function renderEditor(ui: React.ReactElement) {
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
      <AuthContext.Provider value={makeAuthContext()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

function makePage(overrides: Partial<CMSPage> = {}): CMSPage {
  return {
    id: 'page-wave14',
    title: 'Quem somos',
    slug: '/sobre',
    description: 'Descrição inicial',
    blocks: [],
    is_published: false,
    created_at: '2026-12-30T00:00:00.000Z',
    ...overrides,
  };
}

describe('Wave 14 — CMS page editor access, loading and metadata', () => {
  it('does not fetch page data without CMS access', () => {
    const reads: string[] = [];

    renderEditor(
      <CmsPageEditorView
        pageId="restricted-page"
        deps={{
          hasAccessOverride: false,
          pageService: {
            get: async (id) => {
              reads.push(id);
              return null;
            },
            update: async () => null,
          },
        }}
      />,
    );

    expect(reads).toEqual([]);
    expect(screen.queryByText('Página não encontrada')).not.toBeInTheDocument();
    expect(document.querySelector('.loading-spinner')).toBeInTheDocument();
  });

  it('shows a load error when the page service cannot read the page', async () => {
    renderEditor(
      <CmsPageEditorView
        pageId="offline-page"
        deps={{
          hasAccessOverride: true,
          pageService: {
            get: async () => {
              throw new Error('Firestore offline');
            },
            update: async () => null,
          },
        }}
      />,
    );

    expect(await screen.findByText('Erro ao carregar página')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Voltar/i })).toHaveAttribute(
      'href',
      '/app/dashboard/cms',
    );
  });

  it('saves edited page metadata, normalized home slug, cleaned blocks and publish state', async () => {
    const page = makePage({
      blocks: [
        {
          id: 'block-1',
          modId: 'TextWithQuote',
          order: 0,
          props: { text: 'Conteúdo preservado', unused: undefined },
        },
      ],
    });
    const updates: Array<{ id: string; patch: Partial<CMSPage> }> = [];

    renderEditor(
      <CmsPageEditorView
        pageId={page.id}
        deps={{
          hasAccessOverride: true,
          pageService: {
            get: async () => page,
            update: async (id, patch) => {
              updates.push({ id, patch });
              return { ...page, ...patch };
            },
          },
        }}
      />,
    );

    expect(await screen.findByText('Quem somos')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Editar informações'));
    fireEvent.change(screen.getByDisplayValue('Quem somos'), {
      target: { value: 'Sobre a comunidade' },
    });
    fireEvent.change(screen.getByDisplayValue('Descrição inicial'), {
      target: { value: 'Nossa missão e história' },
    });
    fireEvent.change(screen.getByPlaceholderText('sobre-nos'), {
      target: { value: 'Nova Pagina' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Rascunho' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0].id).toBe(page.id);
    expect(updates[0].patch).toEqual({
      title: 'Sobre a comunidade',
      slug: '/nova-pagina',
      description: 'Nossa missão e história',
      blocks: [
        {
          id: 'block-1',
          modId: 'TextWithQuote',
          order: 0,
          props: { text: 'Conteúdo preservado' },
        },
      ],
      is_published: true,
    });
  });

  it('keeps an external URL in custom mode when saving page details', async () => {
    const page = makePage({ slug: 'https://parceiro.example/recanto' });
    const updates: Array<Partial<CMSPage>> = [];

    renderEditor(
      <CmsPageEditorView
        pageId={page.id}
        deps={{
          hasAccessOverride: true,
          pageService: {
            get: async () => page,
            update: async (_id, patch) => {
              updates.push(patch);
              return { ...page, ...patch };
            },
          },
        }}
      />,
    );

    expect(await screen.findByText('Quem somos')).toBeInTheDocument();
    fireEvent.click(screen.getByTitle('Editar informações'));
    expect(screen.getByPlaceholderText('https://exemplo.com')).toHaveValue(
      'https://parceiro.example/recanto',
    );
    fireEvent.change(screen.getByPlaceholderText('https://exemplo.com'), {
      target: { value: 'https://novo-parceiro.example/recanto' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0].slug).toBe('https://novo-parceiro.example/recanto');
  });

  it('adds a real CMS module from the mobile library and persists its default props', async () => {
    const page = makePage();
    const updates: Array<Partial<CMSPage>> = [];

    renderEditor(
      <CmsPageEditorView
        pageId={page.id}
        deps={{
          hasAccessOverride: true,
          pageService: {
            get: async () => page,
            update: async (_id, patch) => {
              updates.push(patch);
              return { ...page, ...patch };
            },
          },
        }}
      />,
    );

    expect(await screen.findByText('Quem somos')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar bloco' }));

    const drawer = screen.getByRole('heading', { name: 'Adicionar Bloco' }).closest('.fixed');
    expect(drawer).not.toBeNull();
    fireEvent.change(within(drawer as HTMLElement).getByPlaceholderText('Digite para buscar...'), {
      target: { value: 'Texto com Citação' },
    });
    fireEvent.click(within(drawer as HTMLElement).getByTitle('Adicionar'));

    expect(await screen.findByTitle('Editar bloco')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0].blocks).toHaveLength(1);
    expect(updates[0].blocks?.[0]).toMatchObject({
      modId: 'TextWithQuote',
      order: 0,
      props: {
        title: '',
        content: '',
        quoteText: '',
        quoteReference: '',
        maxWidth: '4xl',
      },
    });
  });
});
