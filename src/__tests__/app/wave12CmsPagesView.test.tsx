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
    id: 'cms-wave12-admin',
    name: 'Admin CMS Onda 12',
    email: 'cms12@recanto.org',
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

describe('Wave 12 — CMS page child creation and service failure feedback', () => {
  it('creates a page inside a menu container and reports a failed menu update', async () => {
    const pages: CMSPage[] = [
      {
        id: 'home',
        title: 'Início',
        slug: '/',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'container-formation',
        title: 'Formação',
        slug: '#formacao',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        is_menu_container: true,
        menu_order: 1,
        created_at: '',
      },
      {
        id: 'contact',
        title: 'Contato',
        slug: '/contato',
        blocks: [],
        is_published: false,
        show_in_menu: false,
        created_at: '',
      },
    ];
    const created: Array<Partial<CMSPage>> = [];
    const navigations: string[] = [];
    const notifications: string[] = [];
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
          <CmsPagesView
            deps={{
              hasAccessOverride: true,
              onNavigate: (url) => navigations.push(url),
              onNotify: (message) => notifications.push(message),
              pageService: {
                getAll: async () => pages,
                create: async (input) => {
                  created.push(input);
                  return { ...input, id: 'new-child' } as CMSPage;
                },
                update: async (_id, input) => {
                  if (input.show_in_menu !== undefined) throw new Error('Firestore offline');
                  return { ...pages[0], ...input };
                },
                delete: async () => {},
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() => expect(screen.getAllByText('Formação').length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: 'Nova' }));
    await waitFor(() => expect(navigations).toEqual(['/app/dashboard/cms/new-child/edit']));
    expect(created[0]).toMatchObject({
      menu_parent_id: 'container-formation',
      is_published: false,
    });

    fireEvent.click(screen.getByTitle('Adicionar ao menu'));
    await waitFor(() => expect(notifications).toEqual(['Erro ao alterar menu']));
    view.unmount();
  });

  it('detaches children before confirming container deletion', async () => {
    const pages: CMSPage[] = [
      {
        id: 'home',
        title: 'Início',
        slug: '/',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'container-formation',
        title: 'Formação',
        slug: '#formacao',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        is_menu_container: true,
        menu_order: 1,
        created_at: '',
      },
      {
        id: 'lesson',
        title: 'Primeira aula',
        slug: '/primeira-aula',
        blocks: [],
        is_published: false,
        show_in_menu: true,
        menu_parent_id: 'container-formation',
        menu_order: 0,
        created_at: '',
      },
    ];
    const updates: Array<{ id: string; patch: Partial<CMSPage> }> = [];
    const deleted: string[] = [];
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
          <CmsPagesView
            deps={{
              hasAccessOverride: true,
              pageService: {
                getAll: async () => pages,
                create: async (input) => ({ ...input, id: 'unused' }) as CMSPage,
                update: async (id, patch) => {
                  updates.push({ id, patch });
                  return { ...pages.find((page) => page.id === id)!, ...patch };
                },
                delete: async (id) => {
                  deleted.push(id);
                },
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Excluir Formação' })).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Formação' }));
    const deleteButtons = screen.getAllByRole('button', { name: 'Excluir' });
    fireEvent.click(deleteButtons[deleteButtons.length - 1]);

    await waitFor(() => expect(deleted).toEqual(['container-formation']));
    expect(updates).toEqual([{ id: 'lesson', patch: { menu_parent_id: null } }]);
    expect(await screen.findByText('Página excluída!')).toBeInTheDocument();
    view.unmount();
  });
});
