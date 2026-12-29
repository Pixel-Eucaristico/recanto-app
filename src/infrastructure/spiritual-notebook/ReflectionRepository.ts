import { BaseRepository, type BaseRepositoryOps } from '@/shared/firebase/BaseRepository';
import { Reflection, ReflectionStatus } from '@/domain/spiritual-notebook/types';
import {
  ReflectionTrackQuery,
  type TrackQueryOptions,
  type IReflectionRepository,
} from '@/infrastructure/spiritual-notebook/ReflectionRepository.core';

export type { TrackQueryOptions, IReflectionRepository };

export class FirebaseReflectionRepository
  extends BaseRepository<Reflection>
  implements IReflectionRepository
{
  private readonly trackQuery = new ReflectionTrackQuery((filters, opts) =>
    this.queryByFilters(filters, opts),
  );

  constructor(ops?: BaseRepositoryOps) {
    super('spiritual_reflections', ops);
  }

  async findById(id: string): Promise<Reflection | null> {
    return this.get(id);
  }

  async findByUser(userId: string): Promise<Reflection[]> {
    return this.queryByFilters([{ field: 'user_id', operator: '==', value: userId }], {
      orderByField: 'created_at',
      direction: 'desc',
    });
  }

  async findByLesson(userId: string, lessonId: string): Promise<Reflection | null> {
    const results = await this.queryByFilters([
      { field: 'user_id', operator: '==', value: userId },
      { field: 'lesson_id', operator: '==', value: lessonId },
    ]);
    return results[0] ?? null;
  }

  /** Reflexões de várias trilhas (todos os alunos). Usado por formador/admin. */
  async findByTracks(trackIds: string[], opts?: TrackQueryOptions): Promise<Reflection[]> {
    return this.trackQuery.findByTracks(trackIds, opts);
  }

  /** Reflexões de várias trilhas filtradas por status — fila de revisão. */
  async findByTracksAndStatus(
    trackIds: string[],
    status: ReflectionStatus,
    opts?: TrackQueryOptions,
  ): Promise<Reflection[]> {
    return this.trackQuery.findByTracksAndStatus(trackIds, status, opts);
  }

  async remove(id: string): Promise<void> {
    return this.delete(id);
  }
}

export const reflectionRepository = new FirebaseReflectionRepository();
