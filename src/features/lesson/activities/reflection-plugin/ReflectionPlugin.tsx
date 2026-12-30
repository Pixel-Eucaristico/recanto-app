'use client';

import { PenLine } from 'lucide-react';
import { reflectionRepository } from '@/infrastructure/spiritual-notebook/ReflectionRepository';
import { contentVersionService } from '@/application/content-versions/ContentVersionService';
import type {
  LessonComponent,
  LessonComponentRuntimeContext,
  VersionEntry,
} from '@/domain/lesson-components/types';
import type { Reflection } from '@/domain/spiritual-notebook/types';

export interface ReflectionConfig {
  /** Pergunta/prompt exibido pro aluno. */
  prompt?: string;
  /** Quando true, exige `submitted` (não basta draft). Default true. */
  require_submitted?: boolean;
}

export interface ReflectionPluginDeps {
  findByLesson(userId: string, lessonId: string): Promise<Reflection | null>;
  updateReflection(id: string, data: Partial<Reflection>): Promise<unknown>;
  listVersions(
    targetCollection: string,
    targetId: string,
  ): Promise<
    Array<{
      id: string;
      created_at: string;
      created_by: string;
      label?: string;
      payload: unknown;
    }>
  >;
  getVersion(id: string): Promise<{
    id: string;
    target_collection: string;
    target_id: string;
    plugin_kind: string;
    user_id: string;
    payload: Record<string, unknown>;
    created_at: string;
    created_by: string;
    label?: string;
  } | null>;
}

const defaultDeps: ReflectionPluginDeps = {
  findByLesson: (userId, lessonId) => reflectionRepository.findByLesson(userId, lessonId),
  updateReflection: (id, data) => reflectionRepository.update(id, data),
  listVersions: (targetCollection, targetId) =>
    contentVersionService.listByTarget(targetCollection, targetId),
  getVersion: (id) => contentVersionService.getById(id),
};

export async function isReflectionCompleted(
  config: ReflectionConfig,
  ctx: LessonComponentRuntimeContext,
  deps: ReflectionPluginDeps = defaultDeps,
): Promise<boolean> {
  const reflection = await deps.findByLesson(ctx.userId, ctx.lessonId);
  if (!reflection) return false;
  if (config.require_submitted ?? true) {
    return reflection.status === 'submitted' || reflection.status === 'reviewed';
  }
  return Boolean(reflection.content?.trim());
}

export async function getReflectionHistory(
  ctx: LessonComponentRuntimeContext,
  deps: ReflectionPluginDeps = defaultDeps,
): Promise<VersionEntry[]> {
  const reflection = await deps.findByLesson(ctx.userId, ctx.lessonId);
  if (!reflection) return [];
  const versions = await deps.listVersions('spiritual_reflections', reflection.id);
  return versions.map((version) => ({
    id: version.id,
    created_at: version.created_at,
    created_by: version.created_by,
    label: version.label ?? 'Edição',
    payload: version.payload,
  }));
}

export async function restoreReflectionVersion(
  ctx: LessonComponentRuntimeContext,
  versionId: string,
  deps: ReflectionPluginDeps = defaultDeps,
): Promise<void> {
  const version = await deps.getVersion(versionId);
  if (!version || version.target_collection !== 'spiritual_reflections') return;
  const reflection = await deps.findByLesson(ctx.userId, ctx.lessonId);
  if (!reflection) return;
  const content = (version.payload as { content?: string }).content;
  await deps.updateReflection(reflection.id, { content });
}

const ReflectionPlugin: LessonComponent<ReflectionConfig> = {
  kind: 'reflection',
  label: 'Reflexão (Caderno)',
  icon: PenLine,

  defaultConfig: { require_submitted: true },
  defaultRequired: true,

  EditorComponent: ({ config, required, onChange }) => (
    <div className="space-y-2">
      <label className="form-control">
        <span className="label-text text-xs mb-1">Pergunta/prompt</span>
        <textarea
          className="textarea textarea-bordered textarea-sm"
          rows={3}
          value={config.prompt ?? ''}
          onChange={(e) =>
            onChange({ config: { prompt: e.target.value } as Partial<ReflectionConfig> })
          }
          placeholder="O que mais te tocou nessa aula?"
        />
      </label>
      <label className="cursor-pointer flex items-center gap-2">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={config.require_submitted ?? true}
          onChange={(e) =>
            onChange({
              config: { require_submitted: e.target.checked } as Partial<ReflectionConfig>,
            })
          }
        />
        <span className="text-sm">Exigir submissão (não basta rascunho)</span>
      </label>
      <label className="cursor-pointer flex items-center gap-2">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={required}
          onChange={(e) => onChange({ required: e.target.checked })}
        />
        <span className="text-sm">Obrigatória</span>
      </label>
    </div>
  ),

  PlayerComponent: ({ config }) => (
    <div className="alert alert-info text-sm">
      <span>{config.prompt ?? 'Reflita sobre a aula no Caderno Espiritual.'}</span>
    </div>
  ),

  ChecklistRowComponent: ({ config }) => (
    <div className="text-sm">
      Reflexão · {config.require_submitted ? 'submeter' : 'rascunho conta'}
    </div>
  ),

  async isCompleted(config, ctx) {
    return isReflectionCompleted(config, ctx);
  },

  summary(config) {
    return {
      label: 'Reflexão',
      description: config.require_submitted ? 'Submeter no Caderno' : 'Escrever rascunho',
    };
  },

  async getHistory(_config, ctx) {
    return getReflectionHistory(ctx);
  },

  async restoreVersion(_config, ctx, versionId) {
    return restoreReflectionVersion(ctx, versionId);
  },
};

export default ReflectionPlugin;
