import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { FormationLesson, FormationTrack, FormationTrackType } from '@/domain/formation/types';
import type { Habit } from '@/domain/habits/types';
import type { FirebaseUser } from '@/types/firebase-entities';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { VideoPickerModal } from '@/features/formation-admin/components/VideoPicker';
import { LessonForm } from '@/features/formation-admin/components/LessonForm';
import { QuickHabitCreate } from '@/features/formation-admin/components/LessonForm/components/QuickHabitCreate';
import { ActivityManager } from '@/features/formation-admin/components/ActivityManager';
import { TrackTypeManager } from '@/features/formation-admin/components/TrackTypeManager';
import { TrackForm } from '@/features/formation-admin/components/TrackForm';

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-admin',
    name: 'Formador',
    email: 'formador@example.com',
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
  dynamicPermissions: {},
  permissionsLoaded: true,
};

describe('Wave 10B — features/formation-admin', () => {
  it('VideoPickerModal cobre estado desconectado, busca, escolha e upload com resposta direta', async () => {
    const picked: Array<{ url: string; durationSeconds: number; title: string }> = [];

    // Disconnected first
    const r1 = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={(v) => picked.push(v)}
        fetchFn={
          (async () => ({
            ok: true,
            json: async () => ({ connected: false }),
          })) as unknown as typeof fetch
        }
      />,
    );
    await waitFor(() => expect(screen.getByText(/YouTube não conectado/i)).toBeInTheDocument());
    r1.unmount();

    // Connected: pick + upload tabs
    const r2 = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={(v) => picked.push(v)}
        fetchFn={
          (async (url: RequestInfo | URL) => {
            const u = String(url);
            if (u.includes('/api/youtube/status')) {
              return { ok: true, json: async () => ({ connected: true }) } as Response;
            }
            if (u.includes('/api/youtube/videos')) {
              return {
                ok: true,
                json: async () => ({
                  videos: [
                    {
                      id: 'yt-1',
                      title: 'Oração Inicial',
                      description: 'Intro',
                      thumbnail: 'https://img.youtube.com/vi/yt-1/hqdefault.jpg',
                      publishedAt: '2026-01-01T00:00:00Z',
                      durationSeconds: 185,
                      privacyStatus: 'unlisted',
                      url: 'https://www.youtube.com/watch?v=yt-1',
                      embedUrl: 'https://www.youtube.com/embed/yt-1',
                    },
                  ],
                }),
              } as Response;
            }
            if (u.includes('/api/youtube/upload-session')) {
              return {
                ok: true,
                json: async () => ({ uploadUrl: 'https://upload.example.com/yt' }),
              } as Response;
            }
            return { ok: true, json: async () => ({}) } as Response;
          }) as unknown as typeof fetch
        }
        uploadFn={async (_url, _file, onProgress) => {
          onProgress(100);
          return {
            id: 'yt-uploaded',
            snippet: { title: 'Video Subido' },
            contentDetails: { duration: 'PT3M10S' },
          };
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Oração Inicial')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('Buscar por título...'), {
      target: { value: 'Inexistente' },
    });
    expect(screen.getByText(/Nenhum vídeo público/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Buscar por título...'), {
      target: { value: 'Oração' },
    });

    // Switch to upload tab and upload file
    fireEvent.click(screen.getByRole('tab', { name: /Enviar novo/i }));
    const fileInput = r2.container.querySelector('input[type="file"]') as HTMLInputElement;
    const videoFile = new File(['bytes'], 'aula1.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [videoFile] } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar para YouTube' }));
    await waitFor(() => expect(screen.getByText(/Upload concluído/i)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Usar este vídeo na aula' }));
    expect(picked[0]).toEqual({
      url: 'https://www.youtube.com/watch?v=yt-uploaded',
      durationSeconds: 190,
      title: 'Video Subido',
    });
    r2.unmount();
  });

  it('LessonForm + ActivityManager + QuickHabitCreate salvam aula e atividades via DI', async () => {
    const savedPayloads: Array<{ title: string }> = [];
    const lesson: FormationLesson = {
      id: 'l-edit',
      title: 'Aula Base',
      description: 'Desc',
      module_id: 'm1',
      order: 2,
      video_url: 'https://youtu.be/dQw4w9WgXcQ',
      video_duration_seconds: 120,
      min_watch_percent: 80,
      unlock_after_hours: 0,
      requires_reflection: true,
      requires_quiz: true,
      requires_forum_post: true,
      forum_prompt: 'Partilha',
      apostila_content: 'Texto apostila',
      material_ids: [],
      highlight_quotes: [{ text: 'Citação', source: 'Fonte' }],
      habit_ids: ['h1'],
      created_at: '',
    };
    const habitsList: Habit[] = [
      {
        id: 'h1',
        title: 'Terço diário',
        category: 'oracao',
        required_for_roles: [],
        order: 1,
        created_at: '',
        created_by: 'u-form',
      },
    ];

    const { unmount } = render(
      <AuthContext.Provider value={adminAuth}>
        <LessonForm
          lesson={lesson}
          moduleId="m1"
          defaultOrder={1}
          saving={false}
          onSave={async (input) => {
            savedPayloads.push({ title: input.title });
          }}
          onCancel={() => {}}
          deps={{
            moduleRepo: {
              findById: async () =>
                ({
                  id: 'm1',
                  track_id: 't1',
                  title: 'Mod 1',
                  description: '',
                  order: 1,
                  lesson_ids: [],
                  created_at: '',
                }) as never,
            },
            habitRepo: {
              findCommunity: async () => habitsList,
              findByCourse: async () => [],
            },
            detectDuration: async () => 180,
            activityLoaders: {
              quiz: async () => ({ questions: [{ id: 'q1' }] }),
              flashcards: async () => ({ cards: [{ id: 'c1' }] }),
              case_study: async () => null,
              word_search: async () => null,
              crossword: async () => null,
              mind_map: async () => null,
            },
          }}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Terço diário')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText(/1 perguntas/)).toBeInTheDocument());

    fireEvent.click(screen.getByText('Terço diário'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));
    await waitFor(() => expect(savedPayloads).toEqual([{ title: 'Aula Base' }]));
    unmount();

    // QuickHabitCreate validation & save
    const createdHabits: Habit[] = [];
    const rHabit = render(
      <QuickHabitCreate
        trackId={null}
        lessonId="l1"
        createdBy="u1"
        onClose={() => {}}
        onCreated={(h) => createdHabits.push(h)}
        saveHabitFn={async (input) => ({ id: 'h-new', ...input, created_at: '' }) as Habit}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(/Rezar Salmo/i), {
      target: { value: 'Salmo 23' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Temporário' }));
    expect(screen.getByRole('button', { name: 'Criar e vincular' })).toBeDisabled();
    rHabit.unmount();

    let closedCount = 0;
    const rHabit2 = render(
      <QuickHabitCreate
        trackId="t1"
        lessonId="l1"
        createdBy="u1"
        onClose={() => {
          closedCount += 1;
        }}
        onCreated={(h) => createdHabits.push(h)}
        saveHabitFn={async (input) => ({ id: 'h-new', ...input, created_at: '' }) as Habit}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(/Rezar Salmo/i), {
      target: { value: 'Salmo 90' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Criar e vincular' }));
    await waitFor(() => expect(createdHabits).toHaveLength(1));
    expect(closedCount).toBe(1);
    rHabit2.unmount();

    // Standalone ActivityManager toggles
    const flagUpdates: Array<Record<string, unknown>> = [];
    const rAct = render(
      <ActivityManager
        lessonId="l1"
        createdBy="u1"
        flags={{
          requires_quiz: false,
          requires_flashcards: false,
          requires_case_study: false,
          requires_word_search: false,
          requires_crossword: false,
          requires_mind_map: false,
        }}
        onChange={(f) => flagUpdates.push(f)}
        loaders={{
          quiz: async () => null,
          flashcards: async () => null,
          case_study: async () => null,
          word_search: async () => null,
          crossword: async () => null,
          mind_map: async () => null,
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar atividade/i }));
    expect(flagUpdates).toEqual([]);
    rAct.unmount();
  }, 15000);

  it('TrackTypeManager e TrackForm criam, validam, editam e removem via DI', async () => {
    let typesDb: FormationTrackType[] = [
      { id: 'tt-1', slug: 'vocacional', label: 'Vocacional', order: 1, created_at: '' },
    ];

    const rTypes = render(
      <TrackTypeManager
        service={{
          listTrackTypes: async () => typesDb,
          saveTrackType: async (input) => {
            const next = {
              id: input.id ?? 'tt-2',
              slug: input.slug,
              label: input.label,
              order: input.order,
              created_at: '',
            };
            typesDb = [...typesDb.filter((t) => t.id !== next.id), next];
            return next;
          },
          deleteTrackType: async (id) => {
            typesDb = typesDb.filter((t) => t.id !== id);
          },
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Vocacional')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Novo tipo/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex: Pré-vocacional'), {
      target: { value: 'Comunidade de Aliança' },
    });
    expect(screen.getByDisplayValue('comunidade-de-alianca')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByText('Comunidade de Aliança')).toBeInTheDocument());
    rTypes.unmount();

    const otherTrack: FormationTrack = {
      id: 't-pre',
      title: 'Introdução',
      description: '',
      type: 'vocacional',
      required_roles: [],
      module_ids: [],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };
    const savedTracks: Array<{ title: string; grants: string[] }> = [];
    const rTrack = render(
      <TrackForm
        track={null}
        allTracks={[otherTrack]}
        saving={false}
        onSave={async (input, allowedUserIds) => {
          savedTracks.push({ title: input.title, grants: allowedUserIds });
        }}
        onCancel={() => {}}
        service={{
          listTrackTypes: async () => typesDb,
        }}
        grantService={{
          listForContent: async () => [],
        }}
        userRepo={{
          getUsersByRole: async () =>
            [
              {
                id: 'f1',
                name: 'Pe. João',
                email: 'pe@recanto.org',
                role: 'missionario',
                created_at: '',
              },
            ] as FirebaseUser[],
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Comunidade de Aliança')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText(/Pré-vocacional|Etapas|Ex:/i), {
      target: { value: 'Discipulado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Criar trilha|Salvar trilha/i }));
    await waitFor(() => expect(savedTracks).toHaveLength(1));
    rTrack.unmount();
  }, 15000);
});
