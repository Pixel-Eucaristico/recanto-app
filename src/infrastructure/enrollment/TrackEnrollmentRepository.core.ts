import type { TrackEnrollmentRequest } from '@/domain/enrollment/types';

export interface TrackEnrollmentStore {
  queryByFilters(
    filters: Array<{ field: string; operator: string; value: unknown }>,
    opts?: { orderByField?: string; direction?: 'asc' | 'desc'; limitCount?: number },
  ): Promise<TrackEnrollmentRequest[]>;
}

export class TrackEnrollmentRepositoryCore {
  constructor(private readonly store: TrackEnrollmentStore) {}

  async findByUserAndTrack(
    userId: string,
    trackId: string,
  ): Promise<TrackEnrollmentRequest | null> {
    const list = await this.store.queryByFilters([
      { field: 'user_id', operator: '==', value: userId },
      { field: 'track_id', operator: '==', value: trackId },
    ]);
    return [...list].sort((a, b) => b.requested_at.localeCompare(a.requested_at))[0] ?? null;
  }

  async findPendingByTracks(trackIds: string[]): Promise<TrackEnrollmentRequest[]> {
    if (trackIds.length === 0) return [];
    const batches: string[][] = [];
    for (let i = 0; i < trackIds.length; i += 30) batches.push(trackIds.slice(i, i + 30));

    const out: TrackEnrollmentRequest[] = [];
    for (const batch of batches) {
      const list = await this.store.queryByFilters([
        { field: 'status', operator: '==', value: 'pending' },
        { field: 'track_id', operator: 'in', value: batch },
      ]);
      out.push(...list);
    }
    return out.sort((a, b) => a.requested_at.localeCompare(b.requested_at));
  }

  async findApprovedByTracks(trackIds: string[]): Promise<TrackEnrollmentRequest[]> {
    if (trackIds.length === 0) return [];
    const batches: string[][] = [];
    for (let i = 0; i < trackIds.length; i += 30) batches.push(trackIds.slice(i, i + 30));

    const out: TrackEnrollmentRequest[] = [];
    for (const batch of batches) {
      const list = await this.store.queryByFilters([
        { field: 'status', operator: '==', value: 'approved' },
        { field: 'track_id', operator: 'in', value: batch },
      ]);
      out.push(...list);
    }
    return out;
  }

  async findByUser(userId: string): Promise<TrackEnrollmentRequest[]> {
    return this.store.queryByFilters([{ field: 'user_id', operator: '==', value: userId }], {
      orderByField: 'requested_at',
      direction: 'desc',
    });
  }
}
