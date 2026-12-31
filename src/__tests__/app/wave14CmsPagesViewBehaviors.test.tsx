import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { CmsPagesView } from '@/app/(app)/app/dashboard/cms/_CmsPagesView';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { CMSPage } from '@/types/cms-types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthContext(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'cms-pages-wave14-admin',
    name: 'Admin CMS List Onda 14',
    email: 'cms-pages14@recanto.org',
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

function renderPages(ui: React.ReactElement) {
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
    id: 'page-list-wave14',
    title: 'Página publicada',
    slug: '/pagina-publicada',
    blocks: [],
    is_published: false,
    menu_order: 1,
    created_at: '2026-12-30T00:00:00.000Z',
    ...overrides,
  };
}

describe('Wave 14 — CMS page list publication and empty/error states', () => {
  it('keeps a draft after a failed publish and reflects a successful retry', async () => {
    const page = makePage();
    const updates: Array<{ id: string; patch: Partial<CMSPage> }> = [];
    const notifications: string[] = [];
    let failFirstPublish = true;

    renderPages(
      <CmsPagesView
        deps={{
          hasAccessOverride: true,
          onNotify: (message) => notifications.push(message),
          pageService: {
            getAll: async () => [page],
            create: async (input) => ({ ...input, id: 'unused' }) as CMSPage,
            update: async (id, patch) => {
              updates.push({ id, patch });
              if (patch.is_published !== undefined && failFirstPublish) {
                failFirstPublish = false;
                throw new Error('Firestore offline');
              }
              return { ...page, ...patch };
            },
            delete: async () => {},
          },
        }}
      />,
    );

    expect(await screen.findByText('Página publicada')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Publicar' })[0]);

    await waitFor(() => expect(notifications).toEqual(['Erro ao alterar status de publicação']));
    expect(screen.getAllByRole('button', { name: 'Publicar' })).toHaveLength(2);

    fireEvent.click(screen.getAllByRole('button', { name: 'Publicar' })[0]);
    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: 'Despublicar' })).toHaveLength(2),
    );
    expect(updates).toEqual([
      { id: page.id, patch: { is_published: true } },
      { id: page.id, patch: { is_published: true } },
    ]);
  });

  it('shows the empty state when no CMS pages exist', async () => {
    renderPages(
      <CmsPagesView
        deps={{
          hasAccessOverride: true,
          pageService: {
            getAll: async () => [],
            create: async (input) => ({ ...input, id: 'unused' }) as CMSPage,
            update: async () => null,
            delete: async () => {},
          },
        }}
      />,
    );

    expect(await screen.findByText('Nenhuma página criada ainda')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Criar Primeira Página/i })).toHaveAttribute(
      'href',
      '/app/dashboard/cms/new',
    );
  });

  it('shows a load error when the page list cannot be read', async () => {
    renderPages(
      <CmsPagesView
        deps={{
          hasAccessOverride: true,
          pageService: {
            getAll: async () => {
              throw new Error('Firestore offline');
            },
            create: async (input) => ({ ...input, id: 'unused' }) as CMSPage,
            update: async () => null,
            delete: async () => {},
          },
        }}
      />,
    );

    expect(await screen.findByText('Erro ao carregar páginas')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma página criada ainda')).toBeInTheDocument();
  });
});
