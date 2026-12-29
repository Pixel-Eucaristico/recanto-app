import { reflectionRepository } from '@/infrastructure/spiritual-notebook/ReflectionRepository';
import { contentVersionService } from '@/application/content-versions/ContentVersionService';
import { ReflectionService, type ReviewInput, type SaveDraftInput } from './ReflectionService.core';

export { ReflectionService, type ReviewInput, type SaveDraftInput };

export const reflectionService = new ReflectionService(reflectionRepository, contentVersionService);
