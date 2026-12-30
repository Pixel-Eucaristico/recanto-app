import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    id: 'cms-editor-wave12-admin',
    name: 'Admin CMS Editor Onda 12',
    email: 'cms-editor12@recanto.org',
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

describe('Wave 12 — CMS editor missing pages and reserved dashboard URLs', () => {
  it('shows the not-found state when the requested CMS page is absent', async () => {
    const view = renderEditor(
      <CmsPageEditorView
        pageId="missing-page"
        deps={{
          hasAccessOverride: true,
          pageService: { get: async () => null, update: async () => null },
        }}
      />,
    );

    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
    view.unmount();
  });

  it('blocks saving a CMS page inside the reserved /app dashboard namespace', async () => {
    const page: CMSPage = {
      id: 'reserved-page',
      title: 'Página reservada',
      slug: '/app/privado',
      blocks: [],
      is_published: false,
      created_at: '2026-12-30T00:00:00.000Z',
    };
    const notifications: string[] = [];
    const updates: Array<Partial<CMSPage>> = [];
    const view = renderEditor(
      <CmsPageEditorView
        pageId={page.id}
        deps={{
          hasAccessOverride: true,
          onNotify: (message) => notifications.push(message),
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

    await waitFor(() => expect(screen.getByText('Página reservada')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => expect(notifications).toHaveLength(1));
    expect(notifications[0]).toMatch(/não é permitido criar páginas CMS em \/app/i);
    expect(updates).toEqual([]);
    view.unmount();
  });

  it('reports page update failures without claiming the page was saved', async () => {
    const page: CMSPage = {
      id: 'page-update-failure',
      title: 'Página editável',
      slug: '/pagina-editavel',
      blocks: [],
      is_published: true,
      created_at: '2026-12-30T00:00:00.000Z',
    };
    const notifications: string[] = [];
    const view = renderEditor(
      <CmsPageEditorView
        pageId={page.id}
        deps={{
          hasAccessOverride: true,
          onNotify: (message) => notifications.push(message),
          pageService: {
            get: async () => page,
            update: async () => {
              throw new Error('Firestore offline');
            },
          },
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Página editável')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => expect(notifications).toEqual(['Erro ao salvar página']));
    expect(notifications).not.toContain('Página salva com sucesso!');
    view.unmount();
  });
});
