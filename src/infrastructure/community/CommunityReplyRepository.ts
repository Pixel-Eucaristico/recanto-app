import {
  BaseRepository,
  type BaseRepositoryOps,
  type QueryFilter,
} from '@/shared/firebase/BaseRepository';
import { CommunityReply } from '@/domain/community/types';
import type { PageResult } from './CommunityPostRepository';

export class CommunityReplyRepository extends BaseRepository<CommunityReply> {
  constructor(ops?: BaseRepositoryOps) {
    super('community_replies', ops);
  }

  async findByPost(postId: string): Promise<CommunityReply[]> {
    const list = await this.queryByFilters([{ field: 'post_id', operator: '==', value: postId }]);
    return [...list].sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
  }

  async findByUser(userId: string, limitCount = 20): Promise<CommunityReply[]> {
    return this.queryByFilters([{ field: 'created_by', operator: '==', value: userId }], {
      orderByField: 'created_at',
      direction: 'desc',
      limitCount,
    });
  }

  async findByUserPaginated(
    userId: string,
    pageSize: number,
    cursor: string | null,
  ): Promise<PageResult<CommunityReply>> {
    const filters: QueryFilter[] = [{ field: 'created_by', operator: '==', value: userId }];
    if (cursor) filters.push({ field: 'created_at', operator: '<', value: cursor });
    const items = await this.queryByFilters(filters, {
      orderByField: 'created_at',
      direction: 'desc',
      limitCount: pageSize,
    });
    const nextCursor = items.length === pageSize ? items[items.length - 1].created_at : null;
    return { items, nextCursor };
  }
}

export const communityReplyRepository = new CommunityReplyRepository();
