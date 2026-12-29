import {
  BaseRepository,
  type BaseRepositoryOps,
  type QueryFilter,
} from '@/shared/firebase/BaseRepository';
import type { TrackEnrollmentRequest } from '@/domain/enrollment/types';
import { TrackEnrollmentRepositoryCore } from './TrackEnrollmentRepository.core';

export class TrackEnrollmentRepository extends BaseRepository<TrackEnrollmentRequest> {
  private readonly core = new TrackEnrollmentRepositoryCore({
    queryByFilters: (filters, opts) => this.queryByFilters(filters as QueryFilter[], opts),
  });

  constructor(ops?: BaseRepositoryOps) {
    super('track_enrollment_requests', ops);
  }

  async findByUserAndTrack(
    userId: string,
    trackId: string,
  ): Promise<TrackEnrollmentRequest | null> {
    return this.core.findByUserAndTrack(userId, trackId);
  }

  async findPendingByTracks(trackIds: string[]): Promise<TrackEnrollmentRequest[]> {
    return this.core.findPendingByTracks(trackIds);
  }

  async findApprovedByTracks(trackIds: string[]): Promise<TrackEnrollmentRequest[]> {
    return this.core.findApprovedByTracks(trackIds);
  }

  async findByUser(userId: string): Promise<TrackEnrollmentRequest[]> {
    return this.core.findByUser(userId);
  }
}

export const trackEnrollmentRepository = new TrackEnrollmentRepository();
