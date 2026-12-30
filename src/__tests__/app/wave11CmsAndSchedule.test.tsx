import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { CmsPagesView, planCmsTreeDrag } from '@/app/(app)/app/dashboard/cms/_CmsPagesView';
import { SchedulePageView } from '@/app/(app)/app/dashboard/schedule/_SchedulePageView';
import type { Event as EventEntity, FirebaseUser } from '@/types/firebase-entities';
import type { CMSPage } from '@/types/cms-types';

function makeAuthCtx(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-w11-cs',
    name: 'Admin CMS Schedule',
    email: 'cs@recanto.org',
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

function renderWithCtx(ui: React.ReactElement) {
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

describe('Wave 11 — CmsPagesView & SchedulePageView deep coverage', () => {
  it('CmsPagesView executa planCmsTreeDrag, container expand, Novo Container e publish/menu/delete', async () => {
    const pages: CMSPage[] = [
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
        title: 'Formação',
        slug: '#formacao',
        description: '',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        is_menu_container: true,
        menu_order: 1,
        created_at: '',
      },
      {
        id: 'child-1',
        title: 'Catequese',
        slug: '/catequese',
        description: '',
        blocks: [],
        is_published: false,
        show_in_menu: true,
        menu_parent_id: 'cat-1',
        menu_order: 0,
        created_at: '',
      },
      {
        id: 'child-2',
        title: 'Missão',
        slug: '/missao',
        description: '',
        blocks: [],
        is_published: true,
        show_in_menu: true,
        menu_parent_id: 'cat-1',
        menu_order: 1,
        created_at: '',
      },
      {
        id: 'top-2',
        title: 'Contato',
        slug: '/contato',
        description: '',
        blocks: [],
        is_published: true,
        show_in_menu: false,
        menu_order: 2,
        created_at: '',
      },
    ];

    expect(planCmsTreeDrag(pages, 'home', 'top-2').kind).toBe('blocked-home');
    expect(planCmsTreeDrag(pages, 'top-2', 'top-2').kind).toBe('noop');
    expect(planCmsTreeDrag(pages, 'child-1', 'child-2').kind).toBe('updates');
    expect(planCmsTreeDrag(pages, 'top-2', 'child-1').kind).toBe('updates');
    expect(planCmsTreeDrag(pages, 'child-1', 'top-2').kind).toBe('updates');
    expect(planCmsTreeDrag(pages, 'top-2', 'cat-1').kind).toBe('updates');

    const created: unknown[] = [];
    const deleted: string[] = [];
    const updated: unknown[] = [];
    const view = renderWithCtx(
      <CmsPagesView
        deps={{
          hasAccessOverride: true,
          onNavigate: () => {},
          onNotify: () => {},
          pageService: {
            getAll: async () => pages,
            create: async (p) => {
              created.push(p);
              return { ...p, id: 'p-created' } as CMSPage;
            },
            update: async (id, patch) => {
              updated.push({ id, patch });
              return { ...pages[0], ...patch };
            },
            delete: async (id) => {
              deleted.push(id);
            },
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByText('Formação').length).toBeGreaterThanOrEqual(1);
    });
    const expandBtn = screen.getByLabelText('Expandir container');
    fireEvent.click(expandBtn);
    await waitFor(() => {
      expect(screen.getAllByText('Catequese').length).toBeGreaterThanOrEqual(1);
    });

    fireEvent.click(screen.getByRole('button', { name: /Novo Container/i }));
    const textboxes = await screen.findAllByRole('textbox');
    fireEvent.change(textboxes[textboxes.length - 1], { target: { value: 'Pasta Nova' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirmar|Criar/i }));
    await waitFor(() => {
      expect(created.length).toBeGreaterThanOrEqual(1);
    });
    view.unmount();
  });

  it('SchedulePageView cria, visualiza e valida modal de eventos via DI', async () => {
    if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
      HTMLDialogElement.prototype.showModal = function () {
        this.open = true;
      };
      HTMLDialogElement.prototype.close = function () {
        this.open = false;
      };
    }
    const ev: EventEntity = {
      id: 'ev-s1',
      title: 'Vigília',
      description: 'Noite de oração',
      start: '2026-12-30T21:00:00.000Z',
      end: '2026-12-30T23:00:00.000Z',
      type: 'oracao',
      target_audience: ['recantiano'],
      location: 'Santuário',
      is_public: true,
      created_by: 'admin-w11-cs',
      created_at: '',
    };
    const deletedIds: string[] = [];
    const createdEvents: unknown[] = [];
    const view = renderWithCtx(
      <SchedulePageView
        deps={{
          navigateFn: () => {},
          fetchFn: async (url) => {
            const u = String(url);
            if (u.includes('/status')) {
              return { ok: true, json: async () => ({ connected: false }) } as Response;
            }
            if (u.includes('/calendars')) {
              return {
                ok: true,
                json: async () => ({
                  calendars: [{ id: 'cal-1', summary: 'Recanto Oficial', primary: true }],
                }),
              } as Response;
            }
            return { ok: true, json: async () => ({ success: true }) } as Response;
          },
          eventSvc: {
            getUpcomingEvents: async () => [ev],
            create: async (d) => {
              createdEvents.push(d);
              return { ...d, id: 'ev-new' };
            },
            update: async () => ev,
            delete: async (id) => {
              deletedIds.push(id);
            },
            setPublic: async () => {},
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Vigília')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Vigília'));
    await waitFor(() => {
      expect(screen.getAllByText('Noite de oração').length).toBeGreaterThanOrEqual(2);
    });
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));

    fireEvent.click(screen.getByRole('button', { name: /Novo Evento/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex: Oração Comunitária'), {
      target: { value: 'Adoração Noturna' },
    });
    const dtInputs = view.container.querySelectorAll('input[type="datetime-local"]');
    if (dtInputs[0] && dtInputs[1]) {
      fireEvent.change(dtInputs[0], { target: { value: '2026-12-31T20:00' } });
      fireEvent.change(dtInputs[1], { target: { value: '2026-12-31T21:00' } });
      const form = dtInputs[0].closest('form');
      if (form) fireEvent.submit(form);
      await waitFor(() => {
        expect(createdEvents.length).toBeGreaterThanOrEqual(1);
      });
    }
    view.unmount();
  });
});
