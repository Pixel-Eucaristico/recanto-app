import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { SchedulePageView } from '@/app/(app)/app/dashboard/schedule/_SchedulePageView';
import { ProfilePageView } from '@/app/(app)/app/dashboard/profile/_ProfilePageView';
import { MenuEditorView } from '@/app/(app)/app/dashboard/cms/menu/_MenuEditorView';
import type { Event as EventType } from '@/types/firebase-entities';
import type { MenuConfig } from '@/types/cms-types';

function makeRouter(): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };
}

function makeAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: {
      id: 'u1',
      name: 'Maria Admin',
      email: 'maria@recanto.org',
      role: 'admin',
      phone: '19999999999',
      theme_light: 'recanto-light',
      theme_dark: 'recanto-dark',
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
    ...overrides,
  };
}

function wrap(ui: React.ReactElement, authOverrides: Partial<AuthContextProps> = {}) {
  return (
    <AppRouterContext.Provider value={makeRouter()}>
      <AuthContext.Provider value={makeAuth(authOverrides)}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>
  );
}

describe('Wave 9 — Schedule, Profile & MenuEditor Deep Coverage', () => {
  beforeAll(() => {
    if (typeof HTMLDialogElement !== 'undefined') {
      if (!HTMLDialogElement.prototype.showModal) {
        HTMLDialogElement.prototype.showModal = function showModal() {
          this.setAttribute('open', '');
        };
      }
      if (!HTMLDialogElement.prototype.close) {
        HTMLDialogElement.prototype.close = function close() {
          this.removeAttribute('open');
        };
      }
    }
  });

  it('SchedulePageView cobre criação, edição, visualização, exclusão e togglePublic', async () => {
    const eventsDb: EventType[] = [
      {
        id: 'ev-1',
        title: 'Terço Comunitário',
        description: 'Oração do terço',
        type: 'oracao',
        start: '2027-05-01T18:00:00.000Z',
        end: '2027-05-01T19:00:00.000Z',
        location: 'Capela',
        target_audience: ['recantiano'],
        is_public: true,
        created_by: 'u1',
        created_at: '',
      },
    ];
    let deletedId = '';
    let updatedTitle = '';

    const { unmount } = render(
      wrap(
        <SchedulePageView
          deps={{
            eventSvc: {
              getUpcomingEvents: async () => [...eventsDb],
              create: async (d) => ({ ...d, id: 'ev-new' }),
              update: async (_id, d) => {
                updatedTitle = d.title ?? '';
                return null;
              },
              delete: async (id) => {
                deletedId = id;
              },
              setPublic: async () => {},
            },
            fetchFn: (async () => ({
              ok: true,
              json: async () => ({ connected: false }),
            })) as unknown as typeof fetch,
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByText('Terço Comunitário')).toBeInTheDocument());

    // View dialog
    fireEvent.click(screen.getByText('Terço Comunitário'));
    expect(screen.getByText('Fechar')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Fechar'));

    // Edit dialog -> update event
    const rowButtons = screen.getAllByRole('button');
    const editBtn = rowButtons.find((b) => b.querySelector('.lucide-square-pen'));
    if (editBtn) {
      fireEvent.click(editBtn);
      const titleInput = screen.getByPlaceholderText('Ex: Oração Comunitária');
      fireEvent.change(titleInput, { target: { value: 'Terço Vivo' } });
      fireEvent.click(screen.getByRole('button', { name: 'Atualizar Evento' }));
      await waitFor(() => expect(updatedTitle).toBe('Terço Vivo'));
    }

    // Delete dialog
    const delBtn = screen.getAllByRole('button').find((b) => b.querySelector('.lucide-trash-2'));
    if (delBtn) {
      fireEvent.click(delBtn);
      fireEvent.click(screen.getByRole('button', { name: 'Excluir Evento' }));
      await waitFor(() => expect(deletedId).toBe('ev-1'));
    }

    // Create new event
    fireEvent.click(screen.getByRole('button', { name: /Novo Evento/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex: Oração Comunitária'), {
      target: { value: 'Missa Dominical' },
    });
    const dtInputs = document.querySelectorAll('input[type="datetime-local"]');
    fireEvent.change(dtInputs[0], { target: { value: '2027-06-01T10:00' } });
    fireEvent.change(dtInputs[1], { target: { value: '2027-06-01T11:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar Evento' }));
    await waitFor(() => expect(screen.getByText('Missa Dominical')).toBeInTheDocument());

    unmount();
  }, 15000);

  it('SchedulePageView cobre sync, disconnect, connect e seletor de calendário', async () => {
    window.history.pushState({}, '', '/app/dashboard/schedule?step=select_calendar');
    const navigated: string[] = [];

    const { unmount } = render(
      wrap(
        <SchedulePageView
          deps={{
            eventSvc: {
              getUpcomingEvents: async () => [],
              create: async (d) => ({ ...d, id: 'ev-1' }),
              update: async () => null,
              delete: async () => {},
              setPublic: async () => {},
            },
            fetchFn: (async (url: string) => {
              if (url === '/api/calendar/status') {
                return { ok: true, json: async () => ({ connected: true }) };
              }
              if (url === '/api/calendar/list-calendars') {
                return {
                  ok: true,
                  json: async () => ({
                    calendars: [{ id: 'cal-1', summary: 'Recanto Principal', primary: true }],
                  }),
                };
              }
              if (url === '/api/calendar/configure') {
                return { ok: true, json: async () => ({ success: true }) };
              }
              if (url === '/api/calendar/export') {
                return { ok: true, json: async () => ({ stats: { exported: 1 } }) };
              }
              if (url === '/api/calendar/sync') {
                return { ok: true, json: async () => ({ stats: { added: 2 } }) };
              }
              if (url === '/api/calendar/disconnect') {
                return { ok: true, json: async () => ({ success: true }) };
              }
              return { ok: true, json: async () => ({}) };
            }) as unknown as typeof fetch,
            navigateFn: (u) => navigated.push(u),
          }}
        />,
      ),
    );

    await waitFor(() =>
      expect(screen.getByText('Escolha ou Crie um Calendário')).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByText('Recanto Principal'));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Seleção' }));
    await waitFor(() => expect(screen.getByText('Sincronizar')).toBeInTheDocument());

    fireEvent.click(screen.getByText('Sincronizar'));
    await waitFor(() =>
      expect(
        screen.getByText(/Sincronização completa! 2 importados, 1 exportados/i),
      ).toBeInTheDocument(),
    );

    fireEvent.click(screen.getByText('Desconectar'));
    await waitFor(() => expect(screen.getByText('Conectar Google Calendar')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Conectar Google Calendar'));
    await waitFor(() => expect(navigated).toEqual(['/api/calendar/auth']));

    window.history.pushState({}, '', '/');
    unmount();
  }, 15000);

  it('ProfilePageView cobre upload, reset, salvar, criar senha local e vincular Google', async () => {
    const savedUsers: Array<{ id: string; data: Record<string, unknown> }> = [];
    const uploadedPics: string[] = [];
    let linkedGoogle = 0;
    let createdPass = '';

    const { rerender, unmount } = render(
      wrap(
        <ProfilePageView
          deps={{
            uploadFileFn: async () => ({ success: true, url: 'https://cdn/avatar.png' }),
            updateProfilePictureFn: async (_id, url) => {
              uploadedPics.push(url);
            },
            updateUserFn: async (id, data) => {
              savedUsers.push({ id, data: data as Record<string, unknown> });
              return null;
            },
            reloadPageFn: () => {},
          }}
        />,
        {
          authProviders: [],
          linkGoogleAccount: async () => {
            linkedGoogle++;
          },
          createLocalPassword: async (pw) => {
            createdPass = pw;
          },
        },
      ),
    );

    // Upload avatar
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [new File(['img'], 'pic.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(uploadedPics).toEqual(['https://cdn/avatar.png']));

    // Reset & save
    fireEvent.change(screen.getByPlaceholderText('Digite seu nome completo'), {
      target: { value: 'Alterado' },
    });
    fireEvent.click(screen.getByText('Resetar'));
    expect(screen.getByDisplayValue('Maria Admin')).toBeInTheDocument();

    const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(dateInput, { target: { value: '1995-03-15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Alterações' }));
    await waitFor(() => expect(savedUsers).toHaveLength(1));

    // Create local password + link Google
    fireEvent.click(screen.getByText('Criar Senha Local'));
    fireEvent.change(screen.getByPlaceholderText('Nova Senha (mín. 6)'), {
      target: { value: 'senha123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(createdPass).toBe('senha123'));

    fireEvent.click(screen.getByText('Vincular Conta Google'));
    await waitFor(() => expect(linkedGoogle).toBe(1));

    // Loading state when user is null
    rerender(wrap(<ProfilePageView />, { user: null }));
    expect(document.querySelector('.loading-spinner')).toBeInTheDocument();
    unmount();
  });

  it('MenuEditorView cobre inicialização padrão, adicionar item, publicar e salvar', async () => {
    const notifications: string[] = [];
    let savedCount = 0;
    let currentCfg: MenuConfig | null = null;

    const { unmount } = render(
      wrap(
        <MenuEditorView
          deps={{
            menuService: {
              get: async () => currentCfg,
              initializeFromDefault: async () => {
                currentCfg = {
                  id: 'main_menu',
                  items: [{ id: 'm-1', title: 'Início', url: '/', order: 0 }],
                  is_published: false,
                  created_at: '',
                  updated_at: '',
                };
                return currentCfg;
              },
              save: async (cfg) => {
                savedCount++;
                currentCfg = { id: 'main_menu', ...cfg } as MenuConfig;
                return currentCfg;
              },
              publish: async () => {
                if (currentCfg) currentCfg.is_published = true;
              },
              unpublish: async () => {
                if (currentCfg) currentCfg.is_published = false;
              },
            },
            confirmFn: () => true,
            notifyFn: (m) => notifications.push(m),
          }}
        />,
      ),
    );

    await waitFor(() => expect(screen.getByText('Editor de Menu')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item de Menu/i }));
    expect(screen.getByText('Você tem alterações não salvas')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Rascunho/i }));
    await waitFor(() => expect(notifications).toContain('Menu publicado!'));

    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => expect(savedCount).toBe(1));
    unmount();
  });
});
