import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { VideoSessionService, type LoadSessionInput } from './VideoSessionService.core';

export { VideoSessionService, type LoadSessionInput };

export const videoSessionService = new VideoSessionService(progressRepository);
