import { formatorService } from '@/application/formation/FormatorService';
import { contentVersionService } from '@/application/content-versions/ContentVersionService';
import { reflectionRepository } from '@/infrastructure/spiritual-notebook/ReflectionRepository';
import { communityPostRepository } from '@/infrastructure/community/CommunityPostRepository';
import { communityReplyRepository } from '@/infrastructure/community/CommunityReplyRepository';
import { userService } from '@/services/firebase';
import {
  StudentWritingsService,
  type StudentWritingsServiceDeps,
  type WritingsResult,
  type WritingsScopeInput,
} from '@/application/formation/StudentWritingsService.core';

export {
  StudentWritingsService,
  type StudentWritingsServiceDeps,
  type WritingsResult,
  type WritingsScopeInput,
};

export const studentWritingsService = new StudentWritingsService({
  formatorService,
  reflectionRepository,
  communityPostRepository,
  communityReplyRepository,
  contentVersionService,
  userService,
});
