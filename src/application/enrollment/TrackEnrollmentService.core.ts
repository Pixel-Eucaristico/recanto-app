import type { trackEnrollmentRepository } from '@/infrastructure/enrollment/TrackEnrollmentRepository';
import type { ITrackRepository } from '@/infrastructure/formation/TrackRepository';
import type { IProgressRepository } from '@/infrastructure/formation/ProgressRepository';
import type { TrackEnrollmentRequest } from '@/domain/enrollment/types';
import type { FormationTrack } from '@/domain/formation/types';
import type { NotifyInput } from '@/application/notifications/NotificationService.core';

export interface TrackEnrollmentServiceDeps {
  enrollments: Pick<
    typeof trackEnrollmentRepository,
    'findByUserAndTrack' | 'create' | 'update' | 'findPendingByTracks'
  >;
  tracks: Pick<ITrackRepository, 'findById' | 'findAll' | 'findByFormator'>;
  progress: Pick<IProgressRepository, 'findByUser'>;
  getUser: (userId: string) => Promise<{ id: string; name?: string; email?: string } | null>;
  getUsersByRole: (role: 'admin') => Promise<Array<{ id: string }>>;
  notify: (input: NotifyInput) => Promise<unknown>;
  notifyMany: (userIds: string[], payload: Omit<NotifyInput, 'user_id'>) => Promise<void>;
}

export class TrackEnrollmentService {
  constructor(private readonly deps: TrackEnrollmentServiceDeps) {}

  async request(userId: string, trackId: string, note?: string): Promise<TrackEnrollmentRequest> {
    const existing = await this.deps.enrollments.findByUserAndTrack(userId, trackId);
    if (existing && existing.status === 'pending') return existing;

    const [track, user] = await Promise.all([
      this.deps.tracks.findById(trackId),
      this.deps.getUser(userId).catch(() => null),
    ]);
    const created = await this.deps.enrollments.create({
      user_id: userId,
      user_name: user?.name ?? user?.email,
      track_id: trackId,
      track_title: track?.title,
      status: 'pending',
      request_note: note,
      requested_at: new Date().toISOString(),
    });

    const recipients = new Set<string>(track?.formator_ids ?? []);
    try {
      const admins = await this.deps.getUsersByRole('admin');
      for (const a of admins) recipients.add(a.id);
    } catch {
      /* sem admins não trava request */
    }
    recipients.delete(userId);
    if (recipients.size > 0) {
      await this.deps
        .notifyMany(Array.from(recipients), {
          kind: 'enrollment_request',
          title: 'Nova solicitação de acesso',
          body: `${user?.name ?? 'Aluno'} pediu acesso à trilha "${track?.title ?? 'trilha'}".`,
          link: '/app/dashboard/formator/approvals',
          meta: { request_id: created.id, user_id: userId, track_id: trackId },
        })
        .catch(() => {});
    }

    return created;
  }

  async approve(
    requestId: string,
    formatorId: string,
    note?: string,
  ): Promise<TrackEnrollmentRequest | null> {
    return this.decide(requestId, formatorId, 'approved', note);
  }

  async reject(
    requestId: string,
    formatorId: string,
    note?: string,
  ): Promise<TrackEnrollmentRequest | null> {
    return this.decide(requestId, formatorId, 'rejected', note);
  }

  private async decide(
    requestId: string,
    formatorId: string,
    status: 'approved' | 'rejected',
    note?: string,
  ): Promise<TrackEnrollmentRequest | null> {
    const formator = await this.deps.getUser(formatorId).catch(() => null);
    const updated = await this.deps.enrollments.update(requestId, {
      status,
      decided_at: new Date().toISOString(),
      decided_by: formatorId,
      decided_by_name: formator?.name ?? formator?.email,
      decision_note: note,
    });
    if (updated) {
      const verb = status === 'approved' ? 'aprovada' : 'rejeitada';
      await this.deps
        .notify({
          user_id: updated.user_id,
          kind: 'enrollment_decision',
          title: `Solicitação ${verb}`,
          body: `Sua solicitação de acesso a "${updated.track_title ?? 'trilha'}" foi ${verb}${note ? ` — ${note}` : ''}.`,
          link: `/app/dashboard/formation/${updated.track_id}`,
          meta: { request_id: requestId, status },
        })
        .catch(() => {});
    }
    return updated;
  }

  async isApproved(userId: string, track: FormationTrack): Promise<boolean> {
    if (!track.requires_formator_approval) return true;
    const req = await this.deps.enrollments.findByUserAndTrack(userId, track.id);
    return req?.status === 'approved';
  }

  async getRequestStatus(userId: string, trackId: string): Promise<TrackEnrollmentRequest | null> {
    return this.deps.enrollments.findByUserAndTrack(userId, trackId);
  }

  async hasPrerequisitesMet(userId: string, track: FormationTrack): Promise<boolean> {
    const prereqs = track.requires_track_ids ?? [];
    if (prereqs.length === 0) return true;
    const userProgress = await this.deps.progress.findByUser(userId);
    for (const reqTrackId of prereqs) {
      const reqProgresses = userProgress.filter((p) => p.track_id === reqTrackId);
      if (reqProgresses.length === 0) return false;
      const allDone = reqProgresses.every((p) => p.status === 'completed');
      if (!allDone) return false;
    }
    return true;
  }

  async listPendingForFormator(
    formatorId: string,
    isAdmin: boolean,
  ): Promise<TrackEnrollmentRequest[]> {
    if (isAdmin) {
      const all = await this.deps.tracks.findAll();
      return this.deps.enrollments.findPendingByTracks(all.map((t) => t.id));
    }
    const tracks = await this.deps.tracks.findByFormator(formatorId);
    if (tracks.length === 0) return [];
    return this.deps.enrollments.findPendingByTracks(tracks.map((t) => t.id));
  }
}
