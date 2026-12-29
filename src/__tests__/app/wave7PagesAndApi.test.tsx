import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { buildHomeMetadata, renderHomeView } from '@/app/(main)/homePage.core';
import {
  buildDynamicMetadata,
  cleanDynamicBlockProps,
  renderDynamicPageView,
  resolveDynamicSlug,
} from '@/app/(main)/[...slug]/dynamicPage.core';
import { useAdminLibraryPage } from '@/app/(app)/app/dashboard/admin/library/_useAdminLibraryPage';
import { FormatorStudentsView } from '@/app/(app)/app/dashboard/formator/students/_FormatorStudentsView';
import { MenuEditorView } from '@/app/(app)/app/dashboard/cms/menu/_MenuEditorView';
import { ProfilePageView } from '@/app/(app)/app/dashboard/profile/_ProfilePageView';
import { SchedulePageView } from '@/app/(app)/app/dashboard/schedule/_SchedulePageView';
import {
  buildScheduleEventCreate,
  buildScheduleEventUpdate,
  filterVisibleScheduleEvents,
  sortScheduleEvents,
  validateScheduleEventTimes,
} from '@/app/(app)/app/dashboard/schedule/_scheduleHelpers';
import type { CMSPage, MenuConfig } from '@/types/cms-types';
import type { Event as EventType } from '@/types/firebase-entities';
import type { Book, BookChapter } from '@/domain/library/types';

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

describe('Wave 7 — Main Pages, Dynamic CMS, Dashboard Pages & API Routes', () => {
  it('cobre homePage.core e dynamicPage.core (metadata, blocks, rascunho, erro e notFound)', async () => {
    const publishedHome: CMSPage = {
      id: 'home-1',
      title: 'Início Recanto',
      slug: '/',
      description: 'Descrição Home',
      is_published: true,
      blocks: [
        { id: 'b2', modId: 'MissingMod', order: 2, props: {} },
        { id: 'b1', modId: 'HeroMission', order: 1, props: { title: 'Paz e Bem' } },
      ],
      created_at: '',
    } as unknown as CMSPage;

    const meta = await buildHomeMetadata(async () => publishedHome);
    expect(meta.title).toBe('Início Recanto');

    const fallbackMeta = await buildHomeMetadata(async () => {
      throw new Error('fail');
    });
    expect(fallbackMeta.title).toBe('Recanto do Amor Misericordioso');

    const FakeHero = ({ title, priority }: { title?: string; priority?: boolean }) => (
      <div data-priority={String(!!priority)}>{title}</div>
    );
    const homeEl = await renderHomeView(async () => publishedHome, { HeroMission: FakeHero });
    const { unmount: u1 } = render(homeEl);
    expect(screen.getByText('Paz e Bem')).toBeInTheDocument();
    u1();

    const draftEl = await renderHomeView(async () => ({ ...publishedHome, is_published: false }));
    const { unmount: u2 } = render(draftEl);
    expect(screen.getByText('Página em Rascunho')).toBeInTheDocument();
    u2();

    const errEl = await renderHomeView(async () => {
      throw new Error('boom');
    });
    const { unmount: u3 } = render(errEl);
    expect(screen.getByText('Erro ao Carregar Página')).toBeInTheDocument();
    u3();

    expect(await resolveDynamicSlug(Promise.resolve({ slug: ['sobre', 'nos'] }))).toBe(
      '/sobre/nos',
    );
    expect(await resolveDynamicSlug(Promise.resolve({}))).toBe('/');
    expect(
      cleanDynamicBlockProps({
        id: 'x',
        modId: 'Hero',
        order: 0,
        props: { props: { title: 'Nested', empty: '' } },
      } as never),
    ).toEqual({ title: 'Nested' });

    const dynMeta = await buildDynamicMetadata(Promise.resolve({ slug: ['sobre'] }), async () => ({
      ...publishedHome,
      seo: {
        meta_title: 'Sobre SEO',
        meta_description: 'Desc SEO',
        og_image: 'https://img/og.png',
      },
    }));
    expect(dynMeta.title).toBe('Sobre SEO');
    const notFoundMeta = await buildDynamicMetadata(
      Promise.resolve({ slug: ['x'] }),
      async () => null,
    );
    expect(notFoundMeta.title).toBe('Página não encontrada');

    const emptyDyn = await renderDynamicPageView(Promise.resolve({ slug: ['vazia'] }), {
      getPageBySlug: async () => ({ ...publishedHome, blocks: [] }),
      notFoundFn: (() => {
        throw new Error('NOT_FOUND');
      }) as never,
    });
    const { unmount: u4 } = render(emptyDyn);
    expect(screen.getByText('Página sem conteúdo')).toBeInTheDocument();
    u4();

    const richDyn = await renderDynamicPageView(Promise.resolve({ slug: ['sobre'] }), {
      getPageBySlug: async () => ({
        ...publishedHome,
        font_family: 'Roboto',
        bg_color: 'base-200',
      }),
      notFoundFn: (() => {
        throw new Error('NOT_FOUND');
      }) as never,
      modComponents: { HeroMission: FakeHero },
    });
    const { unmount: u5 } = render(richDyn);
    expect(screen.getByText('Paz e Bem')).toBeInTheDocument();
    expect(screen.getByText(/Erro: Mod.*MissingMod/i)).toBeInTheDocument();
    u5();

    await expect(
      renderDynamicPageView(Promise.resolve({ slug: ['404'] }), {
        getPageBySlug: async () => null,
        notFoundFn: (() => {
          throw new Error('NOT_FOUND');
        }) as never,
      }),
    ).rejects.toThrow('NOT_FOUND');
  });

  it('cobre _useAdminLibraryPage via DI', async () => {
    const sampleBook: Book = {
      id: 'b1',
      title: 'Filoteia',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u1',
      created_at: '',
    };
    const savedChapters: unknown[] = [];
    const syncedGrants: unknown[] = [];
    const { result: adminLib, unmount: uLib } = renderHook(() =>
      useAdminLibraryPage({
        useBooksAdminHook: () => ({
          books: [sampleBook],
          loading: false,
          error: null,
          saving: false,
          save: async (b) => ({ ...sampleBook, ...b, id: 'b1' }),
          remove: async () => {},
          reload: async () => {},
        }),
        useLibraryCatalogHook: () => ({
          books: [sampleBook],
          allBooks: [sampleBook],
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
          chapters: [] as BookChapter[],
          loading: false,
          error: null,
          saving: false,
          reload: async () => {},
          saveChapter: async (ch) => {
            savedChapters.push(ch);
            return { id: 'ch-new', ...ch, created_at: '' };
          },
          deleteChapter: async () => {},
        }),
        syncGrants: async (...args) => {
          syncedGrants.push(args);
        },
      }),
    );

    act(() => {
      adminLib.current.setActiveBook(sampleBook);
      adminLib.current.setView('chapters');
    });
    await act(async () => {
      await adminLib.current.handleUpdateBookReferences([]);
      await adminLib.current.handleSaveBook({
        id: 'b1',
        title: 'Filoteia',
        subtitle: '',
        author: 'São Francisco',
        language: 'pt',
        description: '',
        cover_url: '',
        back_cover_url: '',
        category_ids: [],
        tags: 'oração, devoção',
        isbn: '',
        edition: '',
        year: '1609',
        is_published: true,
        spoiler_mode: 'open',
        required_roles: [],
        age_rating: 'L',
        allowed_user_ids: ['u2'],
        created_by: 'u1',
      } as never);
    });
    expect(savedChapters).toHaveLength(1);
    expect(syncedGrants).toHaveLength(1);
    uLib();
  });

  it('cobre _FormatorStudentsView via DI', async () => {
    const csvCalls: string[] = [];
    const { unmount: uStu } = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={makeAuth()}>
          <FormatorStudentsView
            deps={{
              getMyStudents: async () => ({
                tracks: [
                  {
                    id: 't1',
                    title: 'Trilha Discipulado',
                    description: '',
                    type: 'formation' as const,
                    required_roles: [],
                    module_ids: [],
                    age_rating: 'L',
                    is_published: true,
                    order: 0,
                    created_at: '',
                  },
                ],
                students: [
                  {
                    user: {
                      id: 's1',
                      name: 'João Pedro',
                      email: 'joao@recanto.org',
                      role: 'recantiano',
                      created_at: '',
                    },
                    trackIds: ['t1'],
                    totalLessonsTouched: 2,
                    totalLessonsCompleted: 1,
                    lastActivityAt: new Date().toISOString(),
                  },
                ],
                stats: {
                  totalStudents: 1,
                  activeLast7d: 1,
                  attention7to14d: 0,
                  staleOver14d: 0,
                  neverStarted: 0,
                  totalLessonsTouched: 2,
                  totalLessonsCompleted: 1,
                  completionRate: 50,
                  byTrack: [
                    {
                      track: {
                        id: 't1',
                        title: 'Trilha Discipulado',
                        description: '',
                        type: 'formation',
                        required_roles: [],
                        module_ids: [],
                        age_rating: 'L',
                        is_published: true,
                        order: 0,
                        created_at: '',
                      },
                      studentCount: 1,
                      completedLessons: 1,
                      touchedLessons: 2,
                      totalLessons: 2,
                      rate: 50,
                    },
                  ],
                },
              }),
              downloadCsvFn: (filename) => csvCalls.push(filename),
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getAllByText('João Pedro').length).toBeGreaterThanOrEqual(1));
    fireEvent.click(screen.getByRole('button', { name: /CSV/i }));
    expect(csvCalls[0]).toMatch(/^alunos_/);
    fireEvent.change(screen.getByPlaceholderText(/Buscar aluno/i), {
      target: { value: 'Ninguém' },
    });
    expect(screen.getByText(/Nenhum aluno bate com os filtros/i)).toBeInTheDocument();
    uStu();
  }, 15000);

  it('cobre _MenuEditorView via DI', async () => {
    let menuCfg: MenuConfig = {
      id: 'main_menu',
      items: [{ id: 'm1', title: 'Início', url: '/', order: 0 }],
      is_published: false,
      created_at: '',
      updated_at: '',
    };
    const alerts: string[] = [];
    const { unmount: uMenu } = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={makeAuth()}>
          <MenuEditorView
            deps={{
              menuService: {
                get: async () => menuCfg,
                initializeFromDefault: async () => menuCfg,
                save: async (c) => {
                  menuCfg = { ...menuCfg, ...c };
                  return menuCfg;
                },
                publish: async () => {},
                unpublish: async () => {},
              },
              confirmFn: () => true,
              notifyFn: (m) => alerts.push(m),
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('Editor de Menu')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item de Menu/i }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => expect(alerts).toContain('Menu salvo com sucesso!'));
    fireEvent.click(screen.getByRole('button', { name: /Rascunho/i }));
    await waitFor(() => expect(alerts).toContain('Menu publicado!'));
    uMenu();
  });

  it('cobre _ProfilePageView, _SchedulePageView e _scheduleHelpers', async () => {
    const updatedUsers: unknown[] = [];
    const { unmount: uProf } = render(
      <AuthContext.Provider value={makeAuth()}>
        <ProfilePageView
          deps={{
            uploadFileFn: async () => ({ success: true, url: 'https://cdn/avatar.png' }),
            updateProfilePictureFn: async () => {},
            updateUserFn: async (id, data) => {
              updatedUsers.push({ id, data });
              return null;
            },
            reloadPageFn: () => {},
          }}
        />
      </AuthContext.Provider>,
    );
    expect(screen.getByText('Editar Perfil')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Digite seu nome completo'), {
      target: { value: 'Maria Atualizada' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => expect(updatedUsers).toHaveLength(1));
    uProf();

    // _scheduleHelpers pure tests
    const ev1: EventType = {
      id: 'e1',
      title: 'Terço',
      description: 'Oração comunitária',
      type: 'oracao',
      start: '2026-05-01T19:00:00.000Z',
      end: '2026-05-01T20:00:00.000Z',
      is_public: true,
      target_audience: ['recantiano'],
      created_by: 'u1',
      created_at: '',
    };
    const ev2: EventType = {
      id: 'e2',
      title: 'Conselho',
      description: 'Reunião geral',
      type: 'reuniao',
      start: '2026-04-01T19:00:00.000Z',
      end: '2026-04-01T20:00:00.000Z',
      is_public: false,
      target_audience: ['missionario'],
      created_by: 'u1',
      created_at: '',
    };
    expect(filterVisibleScheduleEvents([ev1, ev2], 'visitante', false)).toHaveLength(1);
    expect(sortScheduleEvents([ev1, ev2])[0].id).toBe('e2');
    expect(validateScheduleEventTimes('', '').ok).toBe(false);
    expect(validateScheduleEventTimes('2026-05-02T10:00', '2026-05-01T10:00').ok).toBe(false);
    const valid = validateScheduleEventTimes('2026-05-01T10:00', '2026-05-01T11:00');
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(
        buildScheduleEventUpdate(
          {
            title: 'Upd',
            description: 'Desc',
            startTime: '2026-05-01T10:00',
            endTime: '2026-05-01T11:00',
            type: 'oracao',
            location: 'Capela',
            isPublic: true,
            targetAudience: ['admin'],
          },
          valid.startDate,
          valid.endDate,
        ).location,
      ).toBe('Capela');
      expect(
        buildScheduleEventCreate(
          {
            title: 'New',
            description: 'Desc',
            startTime: '2026-05-01T10:00',
            endTime: '2026-05-01T11:00',
            type: 'formacao',
            location: 'Salão',
            isPublic: false,
            targetAudience: ['missionario'],
          },
          valid.startDate,
          valid.endDate,
          'u1',
        ).created_by,
      ).toBe('u1');
    }

    // SchedulePageView
    const origShowModal = HTMLDialogElement.prototype.showModal;
    const origDialogClose = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.showModal = function showModalPolyfill(this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function closePolyfill(this: HTMLDialogElement) {
      this.open = false;
    };

    try {
      const createdEvents: EventType[] = [];
      const { unmount: uSch } = render(
        <AppRouterContext.Provider value={makeRouter()}>
          <AuthContext.Provider value={makeAuth()}>
            <SchedulePageView
              deps={{
                eventSvc: {
                  getUpcomingEvents: async () => [ev1],
                  create: async (data) => {
                    const created = { ...data, id: 'e-new' } as EventType;
                    createdEvents.push(created);
                    return created;
                  },
                  update: async () => null,
                  delete: async () => {},
                  setPublic: async () => {},
                },
                fetchFn: (async (url: RequestInfo | URL) => {
                  const s = String(url);
                  if (s.includes('/api/calendar/status')) {
                    return { ok: true, json: async () => ({ connected: true }) } as Response;
                  }
                  if (s.includes('/api/calendar/export')) {
                    return {
                      ok: true,
                      json: async () => ({ stats: { exported: 1, total: 1 } }),
                    } as Response;
                  }
                  if (s.includes('/api/calendar/sync')) {
                    return { ok: true, json: async () => ({ stats: { added: 1 } }) } as Response;
                  }
                  return { ok: true, json: async () => ({}) } as Response;
                }) as typeof fetch,
              }}
            />
          </AuthContext.Provider>
        </AppRouterContext.Provider>,
      );

      await waitFor(() => expect(screen.getByText('Agenda Comunitária')).toBeInTheDocument());
      expect(screen.getByText('Terço')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Sincronizar/i }));
      await waitFor(() => expect(screen.getByText(/Sincronização completa/i)).toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: /Novo Evento/i }));
      fireEvent.change(screen.getByPlaceholderText(/Ex: Oração Comunitária/i), {
        target: { value: 'Adoração' },
      });
      const dateInputs = document.querySelectorAll('input[type="datetime-local"]');
      fireEvent.change(dateInputs[0], { target: { value: '2026-06-01T19:00' } });
      fireEvent.click(screen.getByRole('button', { name: /Criar Evento/i }));
      await waitFor(() => expect(createdEvents).toHaveLength(1));
      uSch();
    } finally {
      HTMLDialogElement.prototype.showModal = origShowModal;
      HTMLDialogElement.prototype.close = origDialogClose;
    }
  });
});
