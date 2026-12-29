import type { NotificationRepository } from '@/infrastructure/notifications/NotificationRepository';
import type { Notification, NotificationKind } from '@/domain/notifications/types';

export interface NotifyInput {
  user_id: string;
  kind: NotificationKind;
  title: string;
  body?: string;
  link?: string;
  meta?: Record<string, unknown>;
}

export type NotificationRepo = Pick<
  NotificationRepository,
  'create' | 'findByUser' | 'findUnreadByUser' | 'markRead' | 'markAllRead'
>;

export class NotificationService {
  constructor(private readonly repo: NotificationRepo) {}

  async notify(input: NotifyInput): Promise<Notification> {
    return this.repo.create({
      user_id: input.user_id,
      kind: input.kind,
      title: input.title,
      body: input.body,
      link: input.link,
      meta: input.meta,
      read: false,
      created_at: new Date().toISOString(),
    });
  }

  async notifyMany(userIds: string[], payload: Omit<NotifyInput, 'user_id'>): Promise<void> {
    await Promise.all(userIds.map((uid) => this.notify({ ...payload, user_id: uid })));
  }

  async list(userId: string, limit?: number): Promise<Notification[]> {
    return this.repo.findByUser(userId, limit);
  }

  async listUnread(userId: string): Promise<Notification[]> {
    return this.repo.findUnreadByUser(userId);
  }

  async markRead(id: string): Promise<void> {
    return this.repo.markRead(id);
  }

  async markAllRead(userId: string): Promise<void> {
    return this.repo.markAllRead(userId);
  }
}
