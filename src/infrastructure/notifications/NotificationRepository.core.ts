import type { Notification } from '@/domain/notifications/types';

export interface NotificationRepositoryStore {
  queryByFilters(
    filters: Array<{ field: string; operator: string; value: unknown }>,
    opts?: { orderByField?: string; direction?: 'asc' | 'desc'; limitCount?: number },
  ): Promise<Notification[]>;
  update(id: string, data: Partial<Omit<Notification, 'id'>>): Promise<Notification | null>;
}

export class NotificationRepositoryCore {
  constructor(private readonly store: NotificationRepositoryStore) {}

  async findByUser(userId: string, limitCount = 30): Promise<Notification[]> {
    return this.store.queryByFilters([{ field: 'user_id', operator: '==', value: userId }], {
      orderByField: 'created_at',
      direction: 'desc',
      limitCount,
    });
  }

  async findUnreadByUser(userId: string): Promise<Notification[]> {
    return this.store.queryByFilters(
      [
        { field: 'user_id', operator: '==', value: userId },
        { field: 'read', operator: '==', value: false },
      ],
      { orderByField: 'created_at', direction: 'desc', limitCount: 50 },
    );
  }

  async markRead(id: string): Promise<void> {
    await this.store.update(id, { read: true });
  }

  async markAllRead(userId: string): Promise<void> {
    const unread = await this.findUnreadByUser(userId);
    await Promise.all(unread.map((n) => this.markRead(n.id)));
  }
}
