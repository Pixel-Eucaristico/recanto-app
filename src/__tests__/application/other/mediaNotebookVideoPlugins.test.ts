import { ReflectionService } from '@/application/spiritual-notebook/ReflectionService.core';
import { VideoSessionService } from '@/application/video-player/VideoSessionService.core';
import { MAX_MEDIA_BYTES, MediaService, kindFromMime } from '@/application/media/MediaService.core';
import {
  clearLessonComponents,
  getLessonComponent,
  listLessonComponents,
  registerLessonComponent,
} from '@/application/lesson/LessonComponentRegistry';
import type { IReflectionRepository } from '@/infrastructure/spiritual-notebook/ReflectionRepository';
import type { IProgressRepository } from '@/infrastructure/formation/ProgressRepository';
import type { IMediaRegistryRepository } from '@/infrastructure/media/MediaRegistryRepository';
import type { Reflection } from '@/domain/spiritual-notebook/types';
import type { LessonProgress } from '@/domain/formation/types';
import type { MediaAsset } from '@/domain/media/types';
import type { RecordVersionInput } from '@/application/content-versions/ContentVersionService.core';
import type { LessonComponent } from '@/domain/lesson-components/types';

describe('application/spiritual-notebook/ReflectionService', () => {
  it('saves drafts, snapshots versions, submits, reviews, and appends post-review notes', async () => {
    const items: Reflection[] = [];
    const versions: RecordVersionInput[] = [];
    let seq = 1;

    const repo: IReflectionRepository = {
      async findByUser(userId) {
        return items.filter((r) => r.user_id === userId);
      },
      async findByLesson(userId, lessonId) {
        return items.find((r) => r.user_id === userId && r.lesson_id === lessonId) ?? null;
      },
      async findById(id) {
        return items.find((r) => r.id === id) ?? null;
      },
      async findByTracks() {
        return [];
      },
      async findByTracksAndStatus() {
        return [];
      },
      async create(data) {
        const r: Reflection = { id: `ref-${seq++}`, ...data };
        items.push(r);
        return r;
      },
      async update(id, data) {
        const idx = items.findIndex((r) => r.id === id);
        if (idx < 0) return null;
        items[idx] = { ...items[idx], ...data };
        return items[idx];
      },
      async remove() {},
    };
    const svc = new ReflectionService(repo, {
      async record(input) {
        versions.push(input);
      },
    });

    const draft = await svc.saveDraft({
      userId: 'u1',
      lessonId: 'l1',
      lessonTitle: 'Aula 1',
      moduleTitle: 'Mod 1',
      trackId: 't1',
      trackTitle: 'Trilha 1',
      content: 'curto',
    });
    expect(await svc.listByUser('u1')).toHaveLength(1);
    expect((await svc.findByLesson('u1', 'l1'))?.id).toBe(draft.id);

    // Same content skips snapshot
    await svc.saveDraft({
      userId: 'u1',
      lessonId: 'l1',
      lessonTitle: 'Aula 1',
      moduleTitle: 'Mod 1',
      trackId: 't1',
      trackTitle: 'Trilha 1',
      content: 'curto',
    });
    expect(versions).toHaveLength(0);

    // Too short fails submit
    await expect(svc.submit(draft.id)).rejects.toThrow();

    // Updated content snapshots previous draft
    const validText = 'a'.repeat(100);
    await svc.saveDraft({
      userId: 'u1',
      lessonId: 'l1',
      lessonTitle: 'Aula 1',
      moduleTitle: 'Mod 1',
      trackId: 't1',
      trackTitle: 'Trilha 1',
      content: validText,
    });
    expect(versions).toHaveLength(1);

    await expect(
      svc.review({ reflectionId: draft.id, reviewerId: 'f1', notes: 'Prematuro' }),
    ).rejects.toThrow('Transição de status inválida');
    await expect(svc.submit('missing')).rejects.toThrow('não encontrada');
    const submitted = await svc.submit(draft.id);
    expect(submitted.status).toBe('submitted');
    expect(versions).toHaveLength(2);

    await expect(svc.addPostReviewNote(draft.id, 'u1', 'Nota')).rejects.toThrow('após revisão');

    await expect(
      svc.review({ reflectionId: 'missing', reviewerId: 'f1', notes: 'Ok' }),
    ).rejects.toThrow('não encontrada');
    const reviewed = await svc.review({
      reflectionId: draft.id,
      reviewerId: 'f1',
      notes: 'Muito bom',
    });
    expect(reviewed.status).toBe('reviewed');

    await expect(svc.submit(draft.id)).rejects.toThrow('Transição de status inválida');
    await expect(
      svc.saveDraft({
        userId: 'u1',
        lessonId: 'l1',
        lessonTitle: 'Aula 1',
        moduleTitle: 'Mod 1',
        trackId: 't1',
        trackTitle: 'Trilha 1',
        content: 'nova tentativa',
      }),
    ).rejects.toThrow('edição bloqueada');

    await expect(svc.addPostReviewNote(draft.id, 'u1', '   ')).rejects.toThrow('Nota vazia');
    await expect(svc.addPostReviewNote('missing', 'u1', 'Oi')).rejects.toThrow('não encontrada');
    await expect(svc.addPostReviewNote(draft.id, 'u2', 'Oi')).rejects.toThrow('Sem permissão');

    const withNote = await svc.addPostReviewNote(draft.id, 'u1', 'Continuando meditação');
    expect(withNote.post_review_notes).toHaveLength(1);
  });
});

describe('application/video-player/VideoSessionService', () => {
  it('loads session progress and sets video_completed_at when watch threshold is met', async () => {
    const store = new Map<string, LessonProgress>();
    const repo: IProgressRepository = {
      async getOrCreate(userId, lessonId, moduleId, trackId) {
        const key = `${userId}_${lessonId}`;
        const cur = store.get(key) ?? {
          id: key,
          user_id: userId,
          lesson_id: lessonId,
          module_id: moduleId,
          track_id: trackId,
          status: 'in_progress' as const,
          video_watch_percent: 25,
          video_watch_seconds: 30,
          video_last_position_seconds: 28,
          reflection_submitted: false,
          quiz_passed: false,
          forum_post_made: false,
          created_at: '2026-01-01',
          updated_at: '2026-01-01',
        };
        store.set(key, cur);
        return cur;
      },
      async upsert(userId, lessonId, patch) {
        const key = `${userId}_${lessonId}`;
        const next = { ...store.get(key)!, ...patch };
        store.set(key, next);
        return next;
      },
      async findByUser() {
        return [];
      },
      async findByUserAndTrack() {
        return [];
      },
      async findByUserAndLesson() {
        return null;
      },
      subscribe() {
        return () => {};
      },
    };
    const svc = new VideoSessionService(repo);

    const session = await svc.load({
      userId: 'u1',
      lessonId: 'l1',
      moduleId: 'm1',
      trackId: 't1',
      minWatchPercent: 80,
      durationSeconds: 120,
    });
    expect(session.watchPercent).toBe(25);

    const partial = await svc.save({ ...session, watchPercent: 50 });
    expect(partial.video_completed_at).toBeUndefined();

    const reached = await svc.save({ ...session, watchPercent: 90, watchSeconds: 100 });
    expect(reached.video_completed_at).toBeTruthy();
  });
});

describe('application/media/MediaService', () => {
  it('detects kinds, deduplicates by hash, validates size/HTTP errors, and queries media', async () => {
    expect(kindFromMime('image/png')).toBe('image');
    expect(kindFromMime('video/mp4')).toBe('video');
    expect(kindFromMime('audio/mpeg')).toBe('audio');
    expect(kindFromMime('application/pdf')).toBe('image');

    const assets: MediaAsset[] = [];
    let seq = 1;
    const repo: IMediaRegistryRepository = {
      async findByHash(hash) {
        return assets.find((a) => a.hash === hash) ?? null;
      },
      async create(data) {
        const created: MediaAsset = { id: `m-${seq++}`, ...data };
        assets.push(created);
        return created;
      },
      async findRecent(limit = 30) {
        return assets.slice(0, limit);
      },
      async searchByName(query) {
        return assets.filter((a) => (a.name ?? '').toLowerCase().includes(query.toLowerCase()));
      },
    };

    let nextOk = true;
    const svc = new MediaService(repo, {
      hashFn: async (f) => `hash-${f.name}`,
      fetchFn: async () =>
        (nextOk
          ? { ok: true, json: async () => ({ url: 'https://cdn.test/img.png' }) }
          : { ok: false, json: async () => ({ error: 'Storage full' }) }) as unknown as Response,
    });

    const oversized = { name: 'big.bin', size: MAX_MEDIA_BYTES + 1, type: 'image/png' } as File;
    await expect(svc.upload({ file: oversized, userId: 'u1' })).rejects.toThrow(
      'Arquivo maior que',
    );

    nextOk = false;
    const failFile = { name: 'bad.png', size: 100, type: 'image/png' } as File;
    await expect(svc.upload({ file: failFile, userId: 'u1' })).rejects.toThrow('Storage full');

    nextOk = true;
    const okFile = { name: 'cruz.png', size: 512, type: 'image/png' } as File;
    const first = await svc.upload({ file: okFile, userId: 'u1', folder: 'books' });
    expect(first.reused).toBe(false);
    expect(first.asset.kind).toBe('image');

    const reused = await svc.upload({ file: okFile, userId: 'u1' });
    expect(reused.reused).toBe(true);
    expect(reused.asset.id).toBe(first.asset.id);

    expect(await svc.listRecent()).toHaveLength(1);
    expect(await svc.search('cruz')).toHaveLength(1);
  });
});

describe('application/lesson/LessonComponentRegistry', () => {
  it('registers plugins idempotently, ignores invalid inputs, and clears cleanly', () => {
    clearLessonComponents();
    registerLessonComponent(undefined);
    registerLessonComponent({} as LessonComponent);

    const EmptyStub = () => null;
    const pluginA: LessonComponent<{ v: number }> = {
      kind: 'test-plugin',
      label: 'Plugin A',
      icon: EmptyStub,
      defaultConfig: { v: 1 },
      defaultRequired: false,
      EditorComponent: EmptyStub,
      PlayerComponent: EmptyStub,
      ChecklistRowComponent: EmptyStub,
      isCompleted: async () => true,
      summary: () => ({ label: 'Plugin A' }),
    };

    registerLessonComponent(pluginA);
    registerLessonComponent(pluginA); // idempotent no-op
    expect(getLessonComponent('test-plugin')).toBe(pluginA);
    expect(listLessonComponents()).toHaveLength(1);

    clearLessonComponents();
    expect(listLessonComponents()).toHaveLength(0);
  });
});
