import { communityPostRepository } from '@/infrastructure/community/CommunityPostRepository';
import { communityReplyRepository } from '@/infrastructure/community/CommunityReplyRepository';
import { communityCategoryRepository } from '@/infrastructure/community/CommunityCategoryRepository';
import { pollVoteRepository } from '@/infrastructure/community/PollVoteRepository';
import { contentVersionService } from '@/application/content-versions/ContentVersionService';
import {
  CommunityService,
  type CommunityServiceDeps,
  type CreatePostInput,
  type SaveCategoryInput,
} from '@/application/community/CommunityService.core';

export {
  CommunityService,
  type CommunityServiceDeps,
  type CreatePostInput,
  type SaveCategoryInput,
};

export const communityService = new CommunityService({
  posts: communityPostRepository,
  replies: communityReplyRepository,
  categories: communityCategoryRepository,
  pollVotes: pollVoteRepository,
  contentVersions: contentVersionService,
});
