import { formationService } from '@/application/formation/FormationService';
import {
  LessonPageService,
  type LessonPageData,
  type LessonPageServiceDeps,
} from './LessonPageService.core';

export { LessonPageService, type LessonPageData, type LessonPageServiceDeps };

export const lessonPageService = new LessonPageService({
  getTrackWithProgress: (trackId, userId, habitsBlocked) =>
    formationService.getTrackWithProgress(trackId, userId, habitsBlocked),
});
