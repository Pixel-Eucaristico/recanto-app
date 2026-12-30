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
import {
  FormSubmissionService,
  AdminEmailConfigService,
} from '@/services/firebase/FormSubmissionService';
import { EventService } from '@/services/firebase/EventService';
import { AdminFormationView } from '@/app/(app)/app/dashboard/admin/formation/_AdminFormationView';
import { MainContentView } from '@/app/(app)/app/dashboard/main-content/_MainContentView';
import type { Event as EventEntity, FirebaseUser } from '@/types/firebase-entities';
import type { FormationLesson, FormationModule, FormationTrack } from '@/domain/formation/types';

function makeAuthCtx(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-w11b',
    name: 'Admin Booster',
    email: 'booster@recanto.org',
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

function renderWithCtx(ui: React.ReactElement, ctx: AuthContextProps = makeAuthCtx()) {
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
      <AuthContext.Provider value={ctx}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

describe('Wave 11 Booster — Views & Services deep coverage', () => {
  it('FormSubmissionService, AdminEmailConfigService e EventService cobrem wrapper methods via DI', async () => {
    const submissions = [
      {
        id: 'sub-1',
        type: 'contact' as const,
        data: { name: 'Maria', email: 'maria@test.org', subject: 'Dúvida', message: 'Olá' },
        status: 'new' as const,
        submitted_at: '2026-01-01T10:00:00.000Z',
      },
    ];
    const updates: unknown[] = [];
    const formSvc = new FormSubmissionService({
      create: async () => ({ ...submissions[0], id: 'sub-new' }),
      queryByField: async () => submissions,
      update: async (id, data) => {
        updates.push({ id, data });
      },
      queryRecent: async () => submissions,
    });
    const createdSub = await formSvc.create({
      type: 'contact',
      data: { name: 'Pedro', email: 'p@test.org', subject: 'S', message: 'Oi' },
      status: 'new',
      submitted_at: '2026-01-02T00:00:00.000Z',
    });
    expect(createdSub.id).toBe('sub-new');
    expect(await formSvc.getByType('contact')).toHaveLength(1);
    expect(await formSvc.getByStatus('new')).toHaveLength(1);
    expect(await formSvc.getNewSubmissions()).toHaveLength(1);
    await formSvc.markAsRead('sub-1');
    await formSvc.markAsReplied('sub-1', 'admin-1');
    await formSvc.addNotes('sub-1', 'Respondido');
    await formSvc.archive('sub-1');
    expect(await formSvc.getRecentSubmissions(10)).toHaveLength(1);
    expect(updates.length).toBeGreaterThanOrEqual(4);

    let cfg = {
      email: 'a@recanto.org',
      name: 'Admin Recanto',
      notify_on_contact: true,
      notify_on_story: true,
      updated_at: '',
      updated_by: 'admin',
    };
    const emailCfgSvc = new AdminEmailConfigService({
      get: async () => cfg,
      set: async (data) => {
        cfg = { ...cfg, ...data };
      },
    });
    expect(await emailCfgSvc.getConfig()).toEqual(cfg);
    await emailCfgSvc.updateConfig({ email: 'b@recanto.org' }, 'admin-2');

    const storedEvent: EventEntity = {
      id: 'ev-1',
      title: 'Terço',
      description: 'Capela',
      start: '2026-12-30T19:00:00.000Z',
      end: '2026-12-30T20:00:00.000Z',
      type: 'oracao',
      target_audience: ['recantiano'],
      is_public: true,
      created_by: 'admin-1',
      created_at: '2026-01-01T00:00:00.000Z',
    };
    const storedEventRecord: Record<string, unknown> = { ...storedEvent };
    const synced: string[] = [];
    const evSvc = new EventService({
      ops: {
        create: async () => ({ ...storedEventRecord, id: 'ev-created' }),
        get: async () => storedEventRecord,
        list: async () => [storedEventRecord],
        update: async () => {},
        delete: async () => {},
        queryByField: async () => [storedEventRecord],
        queryWithFilters: async () => [storedEventRecord],
        queryWithOrder: async () => [storedEventRecord],
        onValueChange: () => () => {},
        onQueryChange: () => () => {},
      },
      queryUpcoming: async () => [storedEvent],
      queryPublic: async () => [storedEvent],
      isServerSide: () => true,
      getCalendarService: async () => ({
        getConfig: async () => ({
          calendarId: 'cal-1',
          userId: 'admin-1',
          syncEnabled: true,
          tokens: {
            access_token: 'tok',
            refresh_token: 'ref',
            scope: 'cal',
            token_type: 'Bearer',
            expiry_date: 9999999999,
          },
        }),
        createEventInGoogle: async (ev) => {
          synced.push(`sync:${ev.id}`);
          return 'gid-1';
        },
        updateEventInGoogle: async (ev) => {
          synced.push(`upd:${ev.id}`);
        },
        deleteEventFromGoogle: async (gid) => {
          synced.push(`del:${gid}`);
        },
      }),
    });
    expect(await evSvc.getUpcomingEvents(5, false)).toHaveLength(1);
    expect(await evSvc.getPublicEvents(5)).toHaveLength(1);
    expect(await evSvc.getEventsByType('oracao')).toHaveLength(1);
    expect(await evSvc.getEventsByRole('recantiano')).toHaveLength(1);
    expect(await evSvc.getEventsByPeriod('2026-01-01', '2027-01-01')).toHaveLength(1);
    await evSvc.setPublic('ev-1', false);
    const ce = await evSvc.create({
      title: 'Missa',
      description: 'Matriz',
      start: '2026-12-31T19:00:00.000Z',
      end: '2026-12-31T20:00:00.000Z',
      type: 'celebracao',
      target_audience: ['recantiano'],
      is_public: true,
      created_by: 'admin-1',
      created_at: '2026-01-01T00:00:00.000Z',
    });
    expect(ce.id).toBe('ev-created');
    await evSvc.createAndSync({ ...storedEvent, google_calendar_id: undefined }, 'admin-1');
    await evSvc.updateAndSync('ev-1', { title: 'Terço V2' }, 'admin-1');
    await evSvc.deleteAndSync('ev-1', 'admin-1');
    expect(synced.length).toBeGreaterThanOrEqual(1);
  });

  it('AdminFormationView navega tracks, types, modules e lessons com hooks injetados', () => {
    const noUserView = renderWithCtx(
      <AdminFormationView />,
      makeAuthCtx({ user: null, can: () => false }),
    );
    expect(screen.getByText('Faça login.')).toBeInTheDocument();
    noUserView.unmount();

    const forbiddenView = renderWithCtx(
      <AdminFormationView />,
      makeAuthCtx({
        user: {
          id: 'u-vis',
          name: 'Visitante',
          email: 'v@recanto.org',
          role: 'visitante',
          features: [],
          created_at: '',
        },
        can: () => false,
      }),
    );
    expect(screen.getByText(/Sem permissão pra gerenciar formação/i)).toBeInTheDocument();
    forbiddenView.unmount();

    const track: FormationTrack = {
      id: 'trk-1',
      title: 'Caminho 1',
      description: 'Desc',
      type: 'vocacional',
      required_roles: [],
      module_ids: ['mod-1'],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };
    const mod: FormationModule = {
      id: 'mod-1',
      track_id: 'trk-1',
      title: 'Módulo Alfa',
      description: '',
      lesson_ids: ['ls-1'],
      order: 1,
      created_at: '',
    };
    const lesson: FormationLesson = {
      id: 'ls-1',
      module_id: 'mod-1',
      title: 'Aula Inicial',
      description: '',
      order: 1,
      video_url: '',
      video_duration_seconds: 60,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: false,
      requires_quiz: false,
      requires_forum_post: false,
      material_ids: [],
      highlight_quotes: [],
      created_at: '',
    };

    const view = renderWithCtx(
      <AdminFormationView
        deps={{
          useTracksAdminHook: () => ({
            tracks: [track],
            loading: false,
            error: null,
            saving: false,
            reload: async () => {},
            save: async () => track,
            remove: async () => {},
          }),
          useModulesAdminHook: () => ({
            modules: [mod],
            loading: false,
            error: null,
            saving: false,
            reload: async () => {},
            save: async () => mod,
            remove: async () => {},
          }),
          useLessonsAdminHook: () => ({
            lessons: [lesson],
            loading: false,
            error: null,
            saving: false,
            reload: async () => {},
            save: async () => lesson,
            remove: async () => {},
          }),
          syncGrantsFn: async () => {},
          renderTrackTypeManager: () => <div data-testid="tt-mgr">Tipos Manager</div>,
        }}
      />,
    );

    expect(screen.getByText('Caminho 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Tipos/i }));
    expect(screen.getByTestId('tt-mgr')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Voltar para trilhas/i }));

    // Open modules view
    const openModsBtn = screen.getByRole('button', { name: /Módulos|Abrir/i });
    fireEvent.click(openModsBtn);
    expect(screen.getByText('Módulo Alfa')).toBeInTheDocument();

    // Return via breadcrumb
    fireEvent.click(screen.getByRole('button', { name: 'Trilhas' }));
    expect(screen.getByText('Caminho 1')).toBeInTheDocument();
    view.unmount();
  });

  it('MainContentView carrega, edita abas Hero/Feedbacks/Projects/Evangelization e salva via DI', async () => {
    const putPayloads: unknown[] = [];
    const sampleContent = {
      heroMission: {
        title: 'Recanto Original',
        subtitle: 'Sub',
        badge: 'Bem-vindo',
        ctaText: 'Conheça',
        ctaLink: '/sobre',
      },
      communityFeedbacks: [
        { id: 1, name: 'Ana', role: 'Membro', avatar: 'a.jpg', comment: 'Ótimo', date: '2026' },
      ],
      projects: [
        {
          id: 1,
          title: 'Projeto Vida',
          description: 'Desc',
          image: 'p.jpg',
          category: 'formacao',
          link: '',
        },
      ],
      evangelization: [{ id: 1, title: 'Retiro', description: 'Anual', icon: 'Heart' }],
    };

    const errView = renderWithCtx(
      <MainContentView deps={{ fetchFn: async () => ({ ok: false }) as Response }} />,
    );
    await waitFor(() => {
      expect(screen.getByText('Erro ao carregar conteúdo.')).toBeInTheDocument();
    });
    errView.unmount();

    const view = renderWithCtx(
      <MainContentView
        deps={{
          fetchFn: async (_url, init) => {
            if (init?.method === 'PUT') {
              putPayloads.push(JSON.parse(String(init.body)));
              return { ok: true, json: async () => ({}) } as Response;
            }
            return { ok: true, json: async () => sampleContent } as Response;
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByDisplayValue('Recanto Original')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByDisplayValue('Recanto Original'), {
      target: { value: 'Recanto Atualizado' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));
    await waitFor(() => {
      expect(putPayloads).toHaveLength(1);
    });
    view.unmount();
  });
});
