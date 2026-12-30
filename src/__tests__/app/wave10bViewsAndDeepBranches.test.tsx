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

function makeRouter(): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: async () => true,
    replace: async () => true,
    prefetch: async () => {},
  } as unknown as AppRouterInstance;
}
import { CmsPageEditorView } from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_CmsPageEditorView';
import { CmsPagesView, planCmsTreeDrag } from '@/app/(app)/app/dashboard/cms/_CmsPagesView';
import { MenuEditorView } from '@/app/(app)/app/dashboard/cms/menu/_MenuEditorView';
import { AdminFormationView } from '@/app/(app)/app/dashboard/admin/formation/_AdminFormationView';
import { SchedulePageView } from '@/app/(app)/app/dashboard/schedule/_SchedulePageView';
import { MainContentView } from '@/app/(app)/app/dashboard/main-content/_MainContentView';
import type { CMSPage } from '@/types/cms-types';
import type { Event as EventType } from '@/types/firebase-entities';

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-cms',
    name: 'Admin CMS',
    email: 'cms@recanto.org',
    role: 'admin',
    created_at: '',
  },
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

describe('Wave 10B — App Router views deep branches', () => {
  it('CmsPageEditorView, CmsPagesView e MenuEditorView cobrem edição, árvore e menu via deps', async () => {
    const notifications: string[] = [];
    const page: CMSPage = {
      id: 'pg-1',
      title: 'Sobre Nós',
      slug: '/sobre',
      is_published: true,
      show_in_menu: true,
      menu_order: 1,
      created_at: '',
      blocks: [{ id: 'blk-1', modId: 'HeroSection', order: 0, props: { title: 'Oi' } }],
    };

    const rEdit = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <CmsPageEditorView
            pageId="pg-1"
            deps={{
              hasAccessOverride: true,
              onNotify: (m) => notifications.push(m),
              onConfirm: () => true,
              pageService: {
                get: async () => ({ ...page }),
                update: async () => ({ ...page }),
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getAllByText(/Sobre Nós/i).length).toBeGreaterThanOrEqual(1));
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    rEdit.unmount();

    // planCmsTreeDrag unit checks + CmsPagesView render
    const homePage: CMSPage = {
      id: 'p-home',
      title: 'Home',
      slug: '/',
      is_published: true,
      show_in_menu: true,
      menu_order: 0,
      created_at: '',
      blocks: [],
    };
    const p1: CMSPage = {
      id: 'p-1',
      title: 'Missão',
      slug: '/missao',
      is_published: true,
      show_in_menu: true,
      menu_order: 1,
      created_at: '',
      blocks: [],
    };
    const p2: CMSPage = {
      id: 'p-2',
      title: 'Contatos',
      slug: '/contatos',
      is_published: false,
      show_in_menu: false,
      menu_order: 2,
      created_at: '',
      blocks: [],
    };
    expect(planCmsTreeDrag([homePage, p1, p2], 'p-home', 'p-1').kind).toBe('blocked-home');
    expect(planCmsTreeDrag([homePage, p1, p2], 'p-1', 'p-2').kind).toBe('updates');

    const rPages = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <CmsPagesView
            deps={{
              hasAccessOverride: true,
              onNavigate: () => {},
              onNotify: (m) => notifications.push(m),
              pageService: {
                getAll: async () => [homePage, p1, p2],
                create: async () => ({ ...p1, id: 'p-new' }),
                update: async () => p1,
                delete: async () => {},
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getAllByText('Missão').length).toBeGreaterThanOrEqual(1));
    rPages.unmount();

    // MenuEditorView
    let menuCfg = {
      id: 'main',
      is_published: false,
      created_at: '',
      items: [{ id: 'i1', title: 'Início', url: '/', order: 0 }],
    };
    const rMenu = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <MenuEditorView
            deps={{
              confirmFn: () => true,
              notifyFn: (m) => notifications.push(m),
              menuService: {
                get: async () => null,
                initializeFromDefault: async () => menuCfg,
                save: async (c) => {
                  menuCfg = { ...menuCfg, ...c };
                  return menuCfg;
                },
                publish: async () => {
                  menuCfg = { ...menuCfg, is_published: true };
                },
                unpublish: async () => {
                  menuCfg = { ...menuCfg, is_published: false };
                },
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText(/Editor de Menu/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Rascunho|Publicado/i }));
    rMenu.unmount();
  }, 15000);

  it('AdminFormationView, SchedulePageView e MainContentView navegam e salvam via deps', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>{children}</AuthContext.Provider>
      </AppRouterContext.Provider>
    );

    const rAdminForm = render(
      <AdminFormationView
        deps={{
          useTracksAdminHook: () => ({
            tracks: [
              {
                id: 't1',
                title: 'Trilha 1',
                description: 'Desc',
                type: 'vocacional',
                required_roles: [],
                module_ids: [],
                age_rating: 'L',
                order: 1,
                is_published: true,
                created_at: '',
              },
            ],
            loading: false,
            saving: false,
            error: null,
            reload: async () => {},
            save: async () => ({}) as never,
            remove: async () => {},
          }),
          useModulesAdminHook: () => ({
            modules: [],
            loading: false,
            saving: false,
            error: null,
            reload: async () => {},
            save: async () => ({}) as never,
            remove: async () => {},
          }),
          useLessonsAdminHook: () => ({
            lessons: [],
            loading: false,
            saving: false,
            error: null,
            reload: async () => {},
            save: async () => ({}) as never,
            remove: async () => {},
          }),
          syncGrantsFn: async () => {},
          renderTrackTypeManager: () => <div>TrackTypesMock</div>,
        }}
      />,
      { wrapper },
    );
    expect(screen.getByText('Trilha 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tipos/i }));
    expect(screen.getByText('TrackTypesMock')).toBeInTheDocument();
    rAdminForm.unmount();

    const sampleEvent: EventType = {
      id: 'ev-1',
      title: 'Grupo de Oração',
      description: 'Terço e partilha',
      start: new Date().toISOString(),
      end: new Date(Date.now() + 3600000).toISOString(),
      type: 'oracao',
      target_audience: ['admin'],
      is_public: true,
      created_by: 'u-cms',
      created_at: '',
    };
    const rSched = render(
      <SchedulePageView
        deps={{
          navigateFn: () => {},
          eventSvc: {
            getUpcomingEvents: async () => [sampleEvent],
            create: async (d) => ({ id: 'ev-2', ...d }) as EventType,
            update: async (_id, d) => ({ ...sampleEvent, ...d }),
            delete: async () => {},
            setPublic: async () => {},
          },
          fetchFn: (async () => ({
            ok: true,
            json: async () => ({ connected: false }),
          })) as unknown as typeof fetch,
        }}
      />,
      { wrapper },
    );
    await waitFor(() => expect(screen.getByText('Grupo de Oração')).toBeInTheDocument());
    rSched.unmount();

    const rMain = render(
      <MainContentView
        deps={{
          fetchFn: (async () => ({
            ok: true,
            json: async () => ({
              heroMission: {
                title: 'Recanto',
                description: 'Misericórdia',
                buttonText: 'Saiba mais',
                buttonLink: '/sobre',
                backgroundImage: '',
              },
              communityFeedbacks: [],
              projects: [],
              evangelization: [],
            }),
          })) as unknown as typeof fetch,
        }}
      />,
      { wrapper },
    );
    await waitFor(() => expect(screen.getByDisplayValue('Recanto')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    rMain.unmount();
  }, 15000);
});
