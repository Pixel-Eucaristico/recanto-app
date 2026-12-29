import type { ForumPost, ForumTopic } from '@/types/firebase-entities';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export class ForumTopicServiceCore {
  constructor(
    protected readonly store: Pick<FirebaseServiceStore<ForumTopic>, 'queryByField' | 'update'>,
  ) {}

  async getPinnedTopics(): Promise<ForumTopic[]> {
    return this.store.queryByField('is_pinned', true);
  }

  async getTopicsByCategory(category: string): Promise<ForumTopic[]> {
    return this.store.queryByField('category', category);
  }

  async getTopicsByUser(userId: string): Promise<ForumTopic[]> {
    return this.store.queryByField('created_by', userId);
  }

  async togglePin(topicId: string, isPinned: boolean): Promise<ForumTopic | null> {
    return this.store.update(topicId, { is_pinned: isPinned } as Partial<ForumTopic>);
  }

  async toggleLock(topicId: string, isLocked: boolean): Promise<ForumTopic | null> {
    return this.store.update(topicId, { is_locked: isLocked } as Partial<ForumTopic>);
  }
}

export class ForumPostServiceCore {
  constructor(
    protected readonly store: Pick<
      FirebaseServiceStore<ForumPost>,
      'queryByField' | 'update' | 'delete'
    >,
  ) {}

  async getPostsByTopic(topicId: string): Promise<ForumPost[]> {
    return this.store.queryByField('topic_id', topicId);
  }

  async getPostsByUser(userId: string): Promise<ForumPost[]> {
    return this.store.queryByField('created_by', userId);
  }

  async getPendingPosts(): Promise<ForumPost[]> {
    return this.store.queryByField('is_approved', false);
  }

  async approvePost(postId: string): Promise<ForumPost | null> {
    return this.store.update(postId, { is_approved: true } as Partial<ForumPost>);
  }

  async rejectPost(postId: string): Promise<void> {
    await this.store.delete(postId);
  }
}
