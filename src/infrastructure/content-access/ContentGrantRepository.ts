import {
  BaseRepository,
  type BaseRepositoryOps,
  type QueryFilter,
} from '@/shared/firebase/BaseRepository';
import type { ContentGrant, ContentType } from '@/shared/types/content-access';
import { ContentGrantRepositoryCore } from './ContentGrantRepository.core';

export class ContentGrantRepository extends BaseRepository<ContentGrant> {
  private readonly core = new ContentGrantRepositoryCore({
    queryByFilters: (filters) => this.queryByFilters(filters as QueryFilter[]),
  });

  constructor(ops?: BaseRepositoryOps) {
    super('content_grants', ops);
  }

  async listForUser(userId: string, contentType: ContentType): Promise<ContentGrant[]> {
    return this.core.listForUser(userId, contentType);
  }

  async listForContent(contentId: string, contentType: ContentType): Promise<ContentGrant[]> {
    return this.core.listForContent(contentId, contentType);
  }

  async findOne(
    userId: string,
    contentId: string,
    contentType: ContentType,
  ): Promise<ContentGrant | null> {
    return this.core.findOne(userId, contentId, contentType);
  }
}

export const contentGrantRepository = new ContentGrantRepository();
