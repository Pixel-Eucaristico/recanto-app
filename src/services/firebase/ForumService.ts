import { BaseFirebaseService, type BaseFirebaseOps } from './BaseFirebaseService';
import { ForumPostServiceCore, ForumTopicServiceCore } from './ForumService.core';
import type { ForumPost, ForumTopic } from '@/types/firebase-entities';

export class ForumTopicService extends BaseFirebaseService<ForumTopic> {
  private readonly core = new ForumTopicServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('forum_topics', ops);
  }

  async getPinnedTopics(): Promise<ForumTopic[]> {
    return this.core.getPinnedTopics();
  }

  async getTopicsByCategory(category: string): Promise<ForumTopic[]> {
    return this.core.getTopicsByCategory(category);
  }

  async getTopicsByUser(userId: string): Promise<ForumTopic[]> {
    return this.core.getTopicsByUser(userId);
  }

  async togglePin(topicId: string, isPinned: boolean): Promise<ForumTopic | null> {
    return this.core.togglePin(topicId, isPinned);
  }

  async toggleLock(topicId: string, isLocked: boolean): Promise<ForumTopic | null> {
    return this.core.toggleLock(topicId, isLocked);
  }
}

export class ForumPostService extends BaseFirebaseService<ForumPost> {
  private readonly core = new ForumPostServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('forum_posts', ops);
  }

  async getPostsByTopic(topicId: string): Promise<ForumPost[]> {
    return this.core.getPostsByTopic(topicId);
  }

  async getPostsByUser(userId: string): Promise<ForumPost[]> {
    return this.core.getPostsByUser(userId);
  }

  async getPendingPosts(): Promise<ForumPost[]> {
    return this.core.getPendingPosts();
  }

  async approvePost(postId: string): Promise<ForumPost | null> {
    return this.core.approvePost(postId);
  }

  async rejectPost(postId: string): Promise<void> {
    await this.core.rejectPost(postId);
  }
}

export const forumTopicService = new ForumTopicService();
export const forumPostService = new ForumPostService();
