import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { LessonForm } from '@/features/formation-admin/components/LessonForm/LessonForm';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { Habit } from '@/domain/habits/types';
import type { FormationLesson } from '@/domain/formation/types';
import type { FirebaseUser } from '@/types/firebase-entities';

type LessonFormProps = React.ComponentProps<typeof LessonForm>;
type LessonFormDeps = NonNullable<LessonFormProps['deps']>;

const user: FirebaseUser = {
  id: 'wave15-admin',
  name: 'Admin Formação Onda 15',
  email: 'wave15@recanto.org',
  role: 'admin',
  features: ['*'],
  created_at: '2026-12-31T00:00:00.000Z',
};

const auth: AuthContextProps = {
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

function makeLesson(overrides: Partial<FormationLesson> = {}): FormationLesson {
  return {
    id: 'lesson-wave15',
    title: 'Aula base',
    description: '',
    module_id: 'module-wave15',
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
    created_at: '2026-12-31T00:00:00.000Z',
    ...overrides,
  };
}

function makeHabit(id: string, title: string, source: Habit['source']): Habit {
  return {
    id,
    title,
    category: 'oracao',
    required_for_roles: [],
    order: 0,
    source,
    created_at: '2026-12-31T00:00:00.000Z',
    created_by: 'wave15-admin',
  };
}

function makeDeps(overrides: Partial<LessonFormDeps> = {}): LessonFormDeps {
  return {
    moduleRepo: {
      findById: async () => ({ id: 'module-wave15', track_id: null }) as never,
    },
    habitRepo: {
      findCommunity: async () => [],
      findByCourse: async () => [],
    },
    detectDuration: async () => null,
    activityLoaders: {
      quiz: async () => null,
      flashcards: async () => null,
      case_study: async () => null,
      word_search: async () => null,
      crossword: async () => null,
      mind_map: async () => null,
    },
    ...overrides,
  };
}

function renderForm(props: LessonFormProps) {
  return render(
    <AuthContext.Provider value={auth}>
      <LessonForm {...props} />
    </AuthContext.Provider>,
  );
}

describe('Wave 15 — LessonForm behavior and persistence branches', () => {
  it('merges community and course habits by id and persists add/remove selections', async () => {
    const communityHabit = makeHabit('shared', 'Hábito da comunidade', 'community');
    const courseOverride = makeHabit('shared', 'Hábito da trilha', 'course');
    const courseHabit = makeHabit('course-only', 'Hábito exclusivo', 'course');
    const courseReads: string[] = [];
    const saved: unknown[] = [];
    const deps = makeDeps({
      moduleRepo: {
        findById: async () => ({ id: 'module-wave15', track_id: 'track-wave15' }) as never,
      },
      habitRepo: {
        findCommunity: async () => [communityHabit],
        findByCourse: async (trackId) => {
          courseReads.push(trackId);
          return [courseOverride, courseHabit];
        },
      },
    });

    renderForm({
      lesson: makeLesson({ habit_ids: ['shared'] }),
      moduleId: 'module-wave15',
      defaultOrder: 2,
      saving: false,
      onSave: async (input) => {
        saved.push(input);
      },
      onCancel: () => {},
      deps,
    });

    expect(await screen.findByRole('button', { name: 'Hábito da trilha' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hábito exclusivo' })).toBeInTheDocument();
    expect(screen.queryByText('Hábito da comunidade')).not.toBeInTheDocument();
    expect(courseReads).toEqual(['track-wave15']);

    fireEvent.click(screen.getByRole('button', { name: 'Hábito da trilha' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hábito exclusivo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));

    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({ habit_ids: ['course-only'] });
  });

  it('shows a save error and clears it after a successful retry', async () => {
    const saved: unknown[] = [];
    let shouldFail = true;

    renderForm({
      lesson: makeLesson(),
      moduleId: 'module-wave15',
      defaultOrder: 1,
      saving: false,
      onSave: async (input) => {
        if (shouldFail) {
          shouldFail = false;
          throw new Error('Falha ao salvar a aula');
        }
        saved.push(input);
      },
      onCancel: () => {},
      deps: makeDeps(),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));
    expect(await screen.findByText('Falha ao salvar a aula')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(screen.queryByText('Falha ao salvar a aula')).not.toBeInTheDocument();
  });

  it('reloads form fields when the editor switches to a different lesson', async () => {
    const saved: unknown[] = [];
    const deps = makeDeps();
    const first = makeLesson({ id: 'lesson-first', title: 'Primeira aula' });
    const second = makeLesson({ id: 'lesson-second', title: 'Segunda aula', order: 3 });
    const props: LessonFormProps = {
      lesson: first,
      moduleId: 'module-wave15',
      defaultOrder: 1,
      saving: false,
      onSave: async (input) => {
        saved.push(input);
      },
      onCancel: () => {},
      deps,
    };
    const view = renderForm(props);

    fireEvent.change(screen.getByDisplayValue('Primeira aula'), {
      target: { value: 'Rascunho editado' },
    });
    view.rerender(
      <AuthContext.Provider value={auth}>
        <LessonForm {...props} lesson={second} />
      </AuthContext.Provider>,
    );

    expect(await screen.findByDisplayValue('Segunda aula')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({ id: 'lesson-second', title: 'Segunda aula', order: 3 });
  });

  it('auto-detects video duration after URL changes and keeps a zero result empty', async () => {
    const detectedUrls: string[] = [];
    const saved: unknown[] = [];
    const deps = makeDeps({
      detectDuration: async (url) => {
        detectedUrls.push(url);
        return detectedUrls.length === 1 ? 0 : 155;
      },
    });

    renderForm({
      lesson: makeLesson(),
      moduleId: 'module-wave15',
      defaultOrder: 1,
      saving: false,
      onSave: async (input) => {
        saved.push(input);
      },
      onCancel: () => {},
      deps,
    });

    const videoUrl = screen.getByPlaceholderText('https://youtu.be/... ou cole URL');
    fireEvent.change(videoUrl, { target: { value: ' https://cdn.example/first.mp4 ' } });
    await waitFor(() => expect(detectedUrls).toEqual(['https://cdn.example/first.mp4']), {
      timeout: 2000,
    });
    expect(screen.getByText('auto-preenchido')).toBeInTheDocument();

    fireEvent.change(videoUrl, { target: { value: 'https://cdn.example/second.mp4' } });
    expect(
      await screen.findByText('155s — preenchido automaticamente', {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    expect(detectedUrls).toEqual([
      'https://cdn.example/first.mp4',
      'https://cdn.example/second.mp4',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Salvar aula' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({
      video_url: 'https://cdn.example/second.mp4',
      video_duration_seconds: 155,
    });
  });
});
