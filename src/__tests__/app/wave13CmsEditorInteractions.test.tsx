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
    id: 'cms-editor-interaction-wave13',
    name: 'CMS Editor Onda 13',
    email: 'cms-editor13@recanto.org',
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

describe('Wave 13 — CMS block confirmation and save', () => {
  it('preserves a block when deletion is cancelled and removes it after confirmation', async () => {
    const page: CMSPage = {
      id: 'cms-block-page',
      title: 'Página de teste',
      slug: '/teste',
      blocks: [
        { id: 'block-1', modId: 'TextWithQuote', order: 0, props: { text: 'Texto original' } },
      ],
      is_published: true,
      created_at: '2026-12-30T00:00:00.000Z',
    };
    let confirmDelete = false;
    const saved: Array<Partial<CMSPage>> = [];
    const router: AppRouterInstance = {
      back: () => {},
      forward: () => {},
      refresh: () => {},
      push: () => {},
      replace: () => {},
      prefetch: async () => {},
    };
    const view = render(
      <AppRouterContext.Provider value={router}>
        <AuthContext.Provider value={makeAuthContext()}>
          <CmsPageEditorView
            pageId={page.id}
            deps={{
              hasAccessOverride: true,
              onConfirm: () => confirmDelete,
              onNotify: () => {},
              pageService: {
                get: async () => page,
                update: async (_id, patch) => {
                  saved.push(patch);
                  return { ...page, ...patch };
                },
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Página de teste')).toBeInTheDocument());
    fireEvent.click(screen.getByTitle('Editar bloco'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Bloco' }));
    expect(screen.getByText('Página de teste')).toBeInTheDocument();

    confirmDelete = true;
    fireEvent.click(screen.getByTitle('Editar bloco'));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Bloco' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0].blocks).toEqual([]);
    view.unmount();
  });

  it('persists block order after moving a block down in the editor', async () => {
    const page: CMSPage = {
      id: 'cms-reorder-page',
      title: 'Página com blocos',
      slug: '/pagina-com-blocos',
      blocks: [
        { id: 'block-1', modId: 'TextWithQuote', order: 0, props: { text: 'Primeiro' } },
        { id: 'block-2', modId: 'TextWithQuote', order: 1, props: { text: 'Segundo' } },
      ],
      is_published: true,
      created_at: '2026-12-30T00:00:00.000Z',
    };
    const updates: Array<Partial<CMSPage>> = [];
    const router: AppRouterInstance = {
      back: () => {},
      forward: () => {},
      refresh: () => {},
      push: () => {},
      replace: () => {},
      prefetch: async () => {},
    };
    const view = render(
      <AppRouterContext.Provider value={router}>
        <AuthContext.Provider value={makeAuthContext()}>
          <CmsPageEditorView
            pageId={page.id}
            deps={{
              hasAccessOverride: true,
              onConfirm: () => true,
              pageService: {
                get: async () => page,
                update: async (_id, patch) => {
                  updates.push(patch);
                  return { ...page, ...patch };
                },
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Página com blocos')).toBeInTheDocument());
    const moveDownButtons = screen.getAllByTitle('Mover para baixo');
    const enabledMoveDown = moveDownButtons.find(
      (button) => !(button as HTMLButtonElement).disabled,
    );
    expect(enabledMoveDown).toBeDefined();
    fireEvent.click(enabledMoveDown!);
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0].blocks?.map((block) => block.id)).toEqual(['block-2', 'block-1']);
    expect(updates[0].blocks?.map((block) => block.order)).toEqual([0, 1]);
    view.unmount();
  });
});
