import {
  BaseRepository,
  type BaseRepositoryOps,
  type QueryFilter,
} from '@/shared/firebase/BaseRepository';
import type { Notification } from '@/domain/notifications/types';
import { NotificationRepositoryCore } from './NotificationRepository.core';

export class NotificationRepository extends BaseRepository<Notification> {
  private readonly core = new NotificationRepositoryCore({
    queryByFilters: (filters, opts) => this.queryByFilters(filters as QueryFilter[], opts),
    update: (id, data) => this.update(id, data),
  });

  constructor(ops?: BaseRepositoryOps) {
    super('notifications', ops);
  }

  async findByUser(userId: string, limitCount = 30): Promise<Notification[]> {
    return this.core.findByUser(userId, limitCount);
  }

  async findUnreadByUser(userId: string): Promise<Notification[]> {
    return this.core.findUnreadByUser(userId);
  }

  async markRead(id: string): Promise<void> {
    await this.core.markRead(id);
  }

  async markAllRead(userId: string): Promise<void> {
    await this.core.markAllRead(userId);
  }
}

export const notificationRepository = new NotificationRepository();
