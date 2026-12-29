import { contentGrantRepository } from '@/infrastructure/content-access/ContentGrantRepository';
import { ContentGrantService, type ContentGrantRepo } from './ContentGrantService.core';

export { ContentGrantService, type ContentGrantRepo };

export const contentGrantService = new ContentGrantService(contentGrantRepository);
