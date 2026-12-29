import type {
  prayerIntentionRepository,
  prayerLogRepository,
} from '@/infrastructure/prayer/PrayerRepository';
import type { PrayerIntention, PrayerIntentionKind } from '@/domain/prayer/types';
import type { NotifyInput } from '@/application/notifications/NotificationService.core';

export interface CreateIntentionInput {
  user_id: string;
  body: string;
  kind: PrayerIntentionKind;
  anonymous?: boolean;
}

export interface PrayerServiceDeps {
  intentions: Pick<
    typeof prayerIntentionRepository,
    'listRecent' | 'listByUser' | 'create' | 'get' | 'update'
  >;
  logs: Pick<typeof prayerLogRepository, 'findByUserAndIntention' | 'create'>;
  getUser: (userId: string) => Promise<{ name?: string; email?: string } | null>;
  notify: (input: NotifyInput) => Promise<unknown>;
}

export class PrayerService {
  constructor(private readonly deps: PrayerServiceDeps) {}

  async list(limit?: number): Promise<PrayerIntention[]> {
    return this.deps.intentions.listRecent(limit);
  }

  async listMine(userId: string): Promise<PrayerIntention[]> {
    return this.deps.intentions.listByUser(userId);
  }

  async create(input: CreateIntentionInput): Promise<PrayerIntention> {
    if (!input.body.trim()) throw new Error('Intenção vazia.');
    const user = await this.deps.getUser(input.user_id).catch(() => null);
    return this.deps.intentions.create({
      body: input.body.trim(),
      kind: input.kind,
      anonymous: Boolean(input.anonymous),
      created_by: input.user_id,
      created_by_name: user?.name ?? user?.email,
      prayed_count: 0,
      answered: false,
      created_at: new Date().toISOString(),
    });
  }

  async pray(
    userId: string,
    intentionId: string,
  ): Promise<{ alreadyPrayed: boolean; intention: PrayerIntention | null }> {
    const existing = await this.deps.logs.findByUserAndIntention(userId, intentionId);
    if (existing) {
      const intention = await this.deps.intentions.get(intentionId);
      return { alreadyPrayed: true, intention };
    }
    await this.deps.logs.create({
      intention_id: intentionId,
      user_id: userId,
      prayed_at: new Date().toISOString(),
    });
    const current = await this.deps.intentions.get(intentionId);
    if (!current) return { alreadyPrayed: false, intention: null };
    const updated = await this.deps.intentions.update(intentionId, {
      prayed_count: (current.prayed_count ?? 0) + 1,
    });
    if (current.created_by !== userId) {
      this.deps
        .notify({
          user_id: current.created_by,
          kind: 'generic',
          title: 'Alguém orou pela sua intenção',
          body: current.body.slice(0, 80),
          link: '/app/dashboard/prayer',
          meta: { intention_id: intentionId },
        })
        .catch(() => {});
    }
    return { alreadyPrayed: false, intention: updated };
  }

  async markAnswered(intentionId: string, userId: string): Promise<PrayerIntention | null> {
    const cur = await this.deps.intentions.get(intentionId);
    if (!cur || cur.created_by !== userId)
      throw new Error('Apenas o autor pode marcar como respondida.');
    return this.deps.intentions.update(intentionId, {
      answered: true,
      answered_at: new Date().toISOString(),
    });
  }

  async hasUserPrayed(userId: string, intentionId: string): Promise<boolean> {
    const log = await this.deps.logs.findByUserAndIntention(userId, intentionId);
    return Boolean(log);
  }
}
