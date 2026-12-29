import type { ContentGrant, ContentType } from '@/shared/types/content-access';

export interface ContentGrantRepositoryStore {
  queryByFilters(
    filters: Array<{ field: string; operator: string; value: unknown }>,
  ): Promise<ContentGrant[]>;
}

export class ContentGrantRepositoryCore {
  constructor(private readonly store: ContentGrantRepositoryStore) {}

  async listForUser(userId: string, contentType: ContentType): Promise<ContentGrant[]> {
    return this.store.queryByFilters([
      { field: 'user_id', operator: '==', value: userId },
      { field: 'content_type', operator: '==', value: contentType },
    ]);
  }

  async listForContent(contentId: string, contentType: ContentType): Promise<ContentGrant[]> {
    return this.store.queryByFilters([
      { field: 'content_id', operator: '==', value: contentId },
      { field: 'content_type', operator: '==', value: contentType },
    ]);
  }

  async findOne(
    userId: string,
    contentId: string,
    contentType: ContentType,
  ): Promise<ContentGrant | null> {
    const all = await this.store.queryByFilters([
      { field: 'user_id', operator: '==', value: userId },
      { field: 'content_id', operator: '==', value: contentId },
      { field: 'content_type', operator: '==', value: contentType },
    ]);
    return all[0] ?? null;
  }
}
