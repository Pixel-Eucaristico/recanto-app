import {
  getReflectionHistory,
  isReflectionCompleted,
  restoreReflectionVersion,
  type ReflectionPluginDeps,
} from '@/features/lesson/activities/reflection-plugin/ReflectionPlugin';
import type { LessonComponentRuntimeContext } from '@/domain/lesson-components/types';
import type { Reflection } from '@/domain/spiritual-notebook/types';

const ctx: LessonComponentRuntimeContext = {
  userId: 'reader-wave12',
  trackId: 'track-wave12',
  moduleId: 'module-wave12',
  lessonId: 'lesson-wave12',
};

function makeReflection(status: Reflection['status'], content: string): Reflection {
  return {
    id: 'reflection-wave12',
    user_id: ctx.userId,
    lesson_id: ctx.lessonId,
    lesson_title: 'Aula de teste',
    module_title: 'Módulo de teste',
    track_id: ctx.trackId,
    track_title: 'Trilha de teste',
    content,
    status,
    created_at: '2026-12-30T00:00:00.000Z',
  };
}

describe('Wave 12 — reflection completion, version history and restore', () => {
  it('requires submitted status by default and accepts trimmed drafts when configured', async () => {
    let current: Reflection | null = null;
    const deps: ReflectionPluginDeps = {
      findByLesson: async () => current,
      updateReflection: async () => null,
      listVersions: async () => [],
      getVersion: async () => null,
    };

    expect(await isReflectionCompleted({}, ctx, deps)).toBe(false);
    current = makeReflection('draft', '  texto  ');
    expect(await isReflectionCompleted({}, ctx, deps)).toBe(false);
    expect(await isReflectionCompleted({ require_submitted: false }, ctx, deps)).toBe(true);
    current = makeReflection('draft', '   ');
    expect(await isReflectionCompleted({ require_submitted: false }, ctx, deps)).toBe(false);
    current = makeReflection('submitted', 'texto');
    expect(await isReflectionCompleted({}, ctx, deps)).toBe(true);
    current = makeReflection('reviewed', 'texto');
    expect(await isReflectionCompleted({}, ctx, deps)).toBe(true);
  });

  it('maps version history and restores only a version for the matching reflection', async () => {
    let current: Reflection | null = null;
    let version: Awaited<ReturnType<ReflectionPluginDeps['getVersion']>> = null;
    const updates: Array<{ id: string; data: Partial<Reflection> }> = [];
    const deps: ReflectionPluginDeps = {
      findByLesson: async () => current,
      updateReflection: async (id, data) => {
        updates.push({ id, data });
        return current;
      },
      listVersions: async () => [
        {
          id: 'version-1',
          created_at: '2026-12-30T00:00:00.000Z',
          created_by: ctx.userId,
          payload: { content: 'versão salva' },
        },
        {
          id: 'version-2',
          created_at: '2026-12-31T00:00:00.000Z',
          created_by: ctx.userId,
          label: 'Revisão do formador',
          payload: { content: 'versão revisada' },
        },
      ],
      getVersion: async () => version,
    };

    expect(await getReflectionHistory(ctx, deps)).toEqual([]);
    current = makeReflection('submitted', 'atual');
    expect(await getReflectionHistory(ctx, deps)).toEqual([
      {
        id: 'version-1',
        created_at: '2026-12-30T00:00:00.000Z',
        created_by: ctx.userId,
        label: 'Edição',
        payload: { content: 'versão salva' },
      },
      {
        id: 'version-2',
        created_at: '2026-12-31T00:00:00.000Z',
        created_by: ctx.userId,
        label: 'Revisão do formador',
        payload: { content: 'versão revisada' },
      },
    ]);

    await restoreReflectionVersion(ctx, 'missing', deps);
    expect(updates).toEqual([]);

    version = {
      id: 'version-other',
      target_collection: 'community_posts',
      target_id: 'post-1',
      plugin_kind: 'forum_ask',
      user_id: ctx.userId,
      payload: { content: 'não restaurar' },
      created_at: '2026-12-30T00:00:00.000Z',
      created_by: ctx.userId,
    };
    await restoreReflectionVersion(ctx, version.id, deps);
    expect(updates).toEqual([]);

    version = {
      ...version,
      id: 'version-reflection',
      target_collection: 'spiritual_reflections',
      target_id: current.id,
      plugin_kind: 'reflection',
      payload: { content: 'conteúdo restaurado' },
    };
    await restoreReflectionVersion(ctx, version.id, deps);
    expect(updates).toEqual([{ id: current.id, data: { content: 'conteúdo restaurado' } }]);
  });
});
