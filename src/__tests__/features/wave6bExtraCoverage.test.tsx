import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import AppearanceTab from '@/features/admin/components/AppearanceTab';
import RolesTab from '@/features/admin/components/RolesTab';
import PageTab from '@/features/admin/components/PageTab';
import { CategoryManager } from '@/features/community/components/CategoryManager';
import { CommunityItem } from '@/features/community/components/CommunityItem';
import { TrackForm } from '@/features/formation-admin/components/TrackForm';
import { TrackTypeManager } from '@/features/formation-admin/components/TrackTypeManager';
import { useChapterEditor } from '@/features/library/components/ChapterEditor/hooks/useChapterEditor';
import type { FormationTrack, FormationTrackType } from '@/domain/formation/types';
import type { CommunityCategory, CommunityPost } from '@/domain/community/types';
import type { BookChapter } from '@/domain/library/types';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { PermissionsConfig } from '@/entities/PermissionsConfig';

describe('Wave 6B Admin, Community, Formation-Admin & ChapterEditor Coverage', () => {
  it('AppearanceTab, RolesTab e PageTab operam via DI', async () => {
    const appCfgSvc = {
      getGlobalConfig: async () => ({
        id: 'global',
        dashboard_theme_light: 'recanto-light',
        dashboard_theme_dark: 'recanto-dark',
        updated_at: '',
      }),
      updateGlobalConfig: async () => {},
    };
    const rolesDb: PermissionsConfig[] = [
      { id: 'admin', display_name: 'Administrador', features: ['*'] },
      { id: 'missionario', display_name: 'Missionário', features: ['read:library'] },
    ];
    const permSvc = {
      list: async () => rolesDb,
      update: async () => ({ id: 'admin', features: ['*'] }) as PermissionsConfig,
      create: async (r: PermissionsConfig) => r,
      delete: async () => {},
    };
    const pageFetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        return { ok: true, json: async () => ({}) } as Response;
      }
      return {
        ok: true,
        json: async () => ({
          heroMission: {
            title: 'Recanto',
            description: '',
            buttonText: 'Ver',
            buttonLink: '/',
            backgroundImage: '',
          },
          projects: [],
          evangelizations: [],
          communityFeedbacks: [
            {
              id: 1,
              name: 'Ana',
              role: 'Membro',
              avatar: '',
              comment: 'Ótimo',
              date: '2025-01-01',
            },
          ],
        }),
      } as Response;
    }) as typeof fetch;

    render(
      <div>
        <AppearanceTab configService={appCfgSvc} />
        <RolesTab permissionsService={permSvc} />
        <PageTab fetchFn={pageFetch} />
      </div>,
    );

    await waitFor(() => expect(screen.getByText('Aparência do Dashboard')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('Grupos de Acesso')).toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByText('Conteúdo da Página Principal')).toBeInTheDocument(),
    );

    const saveBtns = screen.getAllByRole('button', { name: /Salvar Alterações/i });
    fireEvent.click(saveBtns[saveBtns.length - 1]);
  });

  it('TrackForm e TrackTypeManager operam via DI', async () => {
    const typesDb: FormationTrackType[] = [
      { id: 'tt1', slug: 'vocacional', label: 'Vocacional', order: 1, created_at: '' },
    ];
    const trackTypesSvc = {
      listTrackTypes: async () => typesDb,
      saveTrackType: async (inp: { id?: string; slug: string; label: string; order: number }) => ({
        ...inp,
        id: 'tt2',
        created_at: '',
      }),
      deleteTrackType: async () => {},
    };
    const formators: FirebaseUser[] = [
      { id: 'f1', name: 'Pe. José', email: 'jose@test.com', role: 'missionario', created_at: '' },
    ];
    const track: FormationTrack = {
      id: 't1',
      title: 'Caminho I',
      description: 'Desc',
      type: 'vocacional',
      required_roles: [],
      module_ids: [],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };
    const savedTracks: string[] = [];

    render(
      <div>
        <TrackTypeManager service={trackTypesSvc} />
        <TrackForm
          track={null}
          allTracks={[track]}
          saving={false}
          service={trackTypesSvc}
          grantService={{ listForContent: async () => [] }}
          userRepo={{ getUsersByRole: async () => formators }}
          onSave={async (inp) => {
            savedTracks.push(inp.title);
          }}
          onCancel={() => {}}
        />
      </div>,
    );

    await waitFor(() => expect(screen.getByText('Tipos de trilha')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('Nova trilha')).toBeInTheDocument());

    fireEvent.change(screen.getByPlaceholderText(/Ex: Catequese/i), {
      target: { value: 'Trilha Nova' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar trilha/i }));
    await waitFor(() => expect(savedTracks).toContain('Trilha Nova'));
  });

  it('CategoryManager e CommunityItem operam via DI e useChapterEditor funciona', async () => {
    let cats: CommunityCategory[] = [
      {
        id: 'c1',
        slug: 'partilhas',
        name: 'Partilhas',
        order: 0,
        created_by: 'u1',
        created_at: '',
      },
    ];
    const commSvc = {
      listCategories: async () => cats,
      saveCategory: async (inp: {
        id?: string;
        name: string;
        description?: string;
        order: number;
        created_by: string;
      }) => {
        const next: CommunityCategory = {
          id: 'c2',
          slug: 'nova',
          name: inp.name,
          description: inp.description,
          order: inp.order,
          created_by: inp.created_by,
          created_at: '',
        };
        cats = [...cats, next];
        return next;
      },
      deleteCategory: async (id: string) => {
        cats = cats.filter((c) => c.id !== id);
      },
    };
    const wallPost: CommunityPost = {
      id: 'p1',
      kind: 'wall',
      title: 'Graça recebida',
      body: 'Deus providenciou.',
      visibility: { scope: 'global' },
      created_by: 'u1',
      created_by_name: 'Maria',
      created_at: '2025-01-01T10:00:00Z',
    };

    render(
      <div>
        <CategoryManager userId="u1" service={commSvc} />
        <CommunityItem
          post={wallPost}
          userId="u1"
          userName="Maria"
          postDeps={{
            postRepo: { get: async () => wallPost },
            service: { listReplies: async () => [] },
          }}
        />
      </div>,
    );

    await waitFor(() => expect(screen.getByText('Partilhas')).toBeInTheDocument());
    expect(screen.getByText('Graça recebida')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/i }));
    expect(screen.getAllByText(/Nova categoria/i).length).toBeGreaterThanOrEqual(2);

    const existingCap: BookChapter = {
      id: 'ch1',
      book_id: 'b1',
      order: 1,
      title: 'Prefácio Antigo',
      kind: 'preface',
      blocks: [{ id: 'b1', kind: 'paragraph', content: 'Texto inicial.', ref: '1:1' }],
      created_at: '',
    };
    const onSaveResults: string[] = [];
    const edHook = renderHook(() =>
      useChapterEditor({
        bookId: 'b1',
        chapter: null,
        defaultOrder: 1,
        saving: false,
        existingChapters: [existingCap],
        onSave: async (p) => {
          onSaveResults.push(p.title);
        },
        onCancel: () => {},
      }),
    );

    act(() => {
      edHook.result.current.setKind('preface');
      edHook.result.current.setTitle('Prefácio Editado');
      edHook.result.current.insertFootnoteMarker('[^1]');
      edHook.result.current.reserveFootnoteNumber();
    });
    expect(edHook.result.current.isDirty).toBe(true);
    expect(edHook.result.current.footnotes.length).toBeGreaterThanOrEqual(1);
    await act(async () => {
      await edHook.result.current.handleSave();
    });
    expect(onSaveResults).toContain('Prefácio Editado');
  });
});
