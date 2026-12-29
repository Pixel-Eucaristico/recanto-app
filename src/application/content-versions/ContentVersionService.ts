import { contentVersionRepository } from '@/infrastructure/content-versions/ContentVersionRepository';
import {
  ContentVersionService,
  type ContentVersionRepo,
  type RecordVersionInput,
} from './ContentVersionService.core';

export { ContentVersionService, type ContentVersionRepo, type RecordVersionInput };

export const contentVersionService = new ContentVersionService(contentVersionRepository);
