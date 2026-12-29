import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useTracksAdmin } from '@/features/formation-admin/hooks/useTracksAdmin';
import { useModulesAdmin } from '@/features/formation-admin/hooks/useModulesAdmin';
import { useLessonsAdmin } from '@/features/formation-admin/hooks/useLessonsAdmin';
import { useTrackTypesAdmin } from '@/features/formation-admin/hooks/useTrackTypesAdmin';
import { TrackList } from '@/features/formation-admin/components/TrackList';
import { ModuleList } from '@/features/formation-admin/components/ModuleList';
import { LessonList } from '@/features/formation-admin/components/LessonList';
import { ModuleForm } from '@/features/formation-admin/components/ModuleForm';
import { LessonStepsPreview } from '@/features/formation-admin/components/LessonStepsPreview';
import { LessonComponentsEditor } from '@/features/formation-admin/components/LessonComponentsEditor';
import type {
  FormationLesson,
  FormationModule,
  FormationTrack,
  FormationTrackType,
} from '@/domain/formation/types';

describe('Formation Admin Hooks & UI Components', () => {
  it('useTracksAdmin, useModulesAdmin, useLessonsAdmin e useTrackTypesAdmin operam via DI', async () => {
    let tracksDb: FormationTrack[] = [
      {
        id: 't1',
        title: 'Trilha Inicial',
        description: 'Base',
        type: 'vocacional',
        required_roles: [],
        module_ids: ['m1'],
        age_rating: 'L',
        order: 1,
        is_published: true,
        created_at: '',
      },
    ];
    const trackSvc = {
      listTracks: async () => tracksDb,
      saveTrack: async (input: { id?: string; title: string }) => {
        const next: FormationTrack = { ...tracksDb[0], ...input, id: input.id ?? 't2' };
        tracksDb = [...tracksDb, next];
        return next;
      },
      deleteTrack: async (id: string) => {
        tracksDb = tracksDb.filter((t) => t.id !== id);
      },
    };
    const tHook = renderHook(() => useTracksAdmin(trackSvc));
    await waitFor(() => expect(tHook.result.current.loading).toBe(false));
    expect(tHook.result.current.tracks).toHaveLength(1);
    await act(async () => {
      await tHook.result.current.save({
        title: 'Trilha 2',
        description: '',
        type: 'vocacional',
        required_roles: [],
        order: 2,
        is_published: false,
      });
      await tHook.result.current.remove('t1');
    });
    expect(tHook.result.current.tracks).toHaveLength(1);

    let modsDb: FormationModule[] = [
      {
        id: 'm1',
        track_id: 't1',
        title: 'Mod 1',
        description: '',
        order: 1,
        lesson_ids: [],
        created_at: '',
      },
    ];
    const modSvc = {
      listModulesByTrack: async () => modsDb,
      saveModule: async (input: { id?: string; track_id: string; title: string }) => {
        const next: FormationModule = { ...modsDb[0], ...input, id: input.id ?? 'm2' };
        modsDb = [...modsDb, next];
        return next;
      },
      deleteModule: async (id: string) => {
        modsDb = modsDb.filter((m) => m.id !== id);
      },
    };
    const mHook = renderHook(() => useModulesAdmin('t1', modSvc));
    await waitFor(() => expect(mHook.result.current.loading).toBe(false));
    await act(async () => {
      await mHook.result.current.save({
        track_id: 't1',
        title: 'Mod 2',
        description: '',
        order: 2,
      });
      await mHook.result.current.remove('m1');
    });
    expect(mHook.result.current.modules).toHaveLength(1);

    let lessonsDb: FormationLesson[] = [
      {
        id: 'l1',
        module_id: 'm1',
        title: 'Aula 1',
        description: '',
        order: 1,
        video_url: '',
        video_duration_seconds: 0,
        min_watch_percent: 80,
        unlock_after_hours: 0,
        requires_reflection: false,
        requires_quiz: false,
        requires_forum_post: false,
        material_ids: [],
        highlight_quotes: [],
        created_at: '',
      },
    ];
    const lessonSvc = {
      listLessonsByModule: async () => lessonsDb,
      saveLesson: async (input: { id?: string; module_id: string; title: string }) => {
        const next: FormationLesson = { ...lessonsDb[0], ...input, id: input.id ?? 'l2' };
        lessonsDb = [...lessonsDb, next];
        return next;
      },
      deleteLesson: async (id: string) => {
        lessonsDb = lessonsDb.filter((l) => l.id !== id);
      },
    };
    const lHook = renderHook(() => useLessonsAdmin('m1', lessonSvc));
    await waitFor(() => expect(lHook.result.current.loading).toBe(false));
    await act(async () => {
      await lHook.result.current.save({
        module_id: 'm1',
        title: 'Aula 2',
        description: '',
        order: 2,
        video_url: '',
        video_duration_seconds: 0,
        min_watch_percent: 80,
        unlock_after_hours: 0,
        requires_reflection: false,
        requires_quiz: false,
        requires_forum_post: false,
        material_ids: [],
        highlight_quotes: [],
      });
      await lHook.result.current.remove('l1');
    });
    expect(lHook.result.current.lessons).toHaveLength(1);

    let typesDb: FormationTrackType[] = [
      { id: 'tt1', slug: 'etapas', label: 'Etapas', order: 1, created_at: '' },
    ];
    const ttSvc = {
      listTrackTypes: async () => typesDb,
      saveTrackType: async (input: { id?: string; slug: string; label: string; order: number }) => {
        const next: FormationTrackType = { ...input, id: input.id ?? 'tt2', created_at: '' };
        typesDb = [...typesDb, next];
        return next;
      },
      deleteTrackType: async (id: string) => {
        typesDb = typesDb.filter((t) => t.id !== id);
      },
    };
    const ttHook = renderHook(() => useTrackTypesAdmin(ttSvc));
    await waitFor(() => expect(ttHook.result.current.loading).toBe(false));
    await act(async () => {
      await ttHook.result.current.save({ slug: 'nova', label: 'Nova', order: 2 });
      await ttHook.result.current.remove('tt1');
    });
    expect(ttHook.result.current.types).toHaveLength(1);
  });

  it('TrackList, ModuleList, LessonList, ModuleForm, LessonStepsPreview e LessonComponentsEditor funcionam', async () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Carisma I',
      description: 'Desc',
      type: 'vocacional',
      required_roles: [],
      module_ids: ['m1'],
      age_rating: 'L',
      order: 1,
      is_published: false,
      created_at: '',
    };
    const mod: FormationModule = {
      id: 'm1',
      track_id: 't1',
      title: 'Módulo Alfa',
      description: 'Intro',
      order: 1,
      lesson_ids: ['l1'],
      created_at: '',
    };
    const lesson: FormationLesson = {
      id: 'l1',
      module_id: 'm1',
      title: 'Aula Vídeo',
      description: 'Conteúdo',
      order: 1,
      video_url: 'https://youtu.be/abc',
      video_duration_seconds: 120,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: true,
      requires_quiz: false,
      requires_forum_post: true,
      apostila_content: 'Texto apostila',
      material_ids: [],
      highlight_quotes: [{ text: 'Citação', source: 'Diário' }],
      book_citations: [{ book_id: 'b1' }],
      created_at: '',
    };

    const actions: string[] = [];
    render(
      <div>
        <TrackList
          tracks={[track]}
          onEdit={(t) => actions.push(`editT:${t.id}`)}
          onOpenModules={(t) => actions.push(`openM:${t.id}`)}
          onDelete={(t) => actions.push(`delT:${t.id}`)}
        />
        <ModuleList
          modules={[mod]}
          onCreate={() => actions.push('newM')}
          onEdit={(m) => actions.push(`editM:${m.id}`)}
          onOpenLessons={(m) => actions.push(`openL:${m.id}`)}
          onDelete={(m) => actions.push(`delM:${m.id}`)}
        />
        <LessonList
          lessons={[lesson]}
          onCreate={() => actions.push('newL')}
          onEdit={(l) => actions.push(`editL:${l.id}`)}
          onDelete={(l) => actions.push(`delL:${l.id}`)}
        />
        <ModuleForm
          module={null}
          trackId="t1"
          defaultOrder={2}
          saving={false}
          onSave={async (inp) => {
            actions.push(`saveM:${inp.title}`);
          }}
          onClose={() => actions.push('closeM')}
        />
        <LessonStepsPreview lesson={lesson} />
        <LessonComponentsEditor
          value={[]}
          onChange={(next) => actions.push(`comp:${next.length}`)}
        />
      </div>,
    );

    expect(screen.getByText('Carisma I')).toBeInTheDocument();
    expect(screen.getByText('rascunho')).toBeInTheDocument();
    expect(screen.getByText('Módulo Alfa')).toBeInTheDocument();
    expect(screen.getByText('Aula Vídeo')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Módulos/i }));
    fireEvent.click(screen.getByRole('button', { name: /Novo módulo/i }));
    fireEvent.click(screen.getByRole('button', { name: /Nova aula/i }));

    fireEvent.change(screen.getByPlaceholderText(/Ex: Introdução à oração/i), {
      target: { value: 'Módulo Novo' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Salvar$/i }));
    await waitFor(() => expect(actions).toContain('saveM:Módulo Novo'));
    expect(actions).toContain('openM:t1');
    expect(actions).toContain('newM');
    expect(actions).toContain('newL');
  });
});
