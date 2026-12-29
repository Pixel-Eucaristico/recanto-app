import { formatorService } from '@/application/formation/FormatorService';
import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { lessonRepository } from '@/infrastructure/formation/LessonRepository';
import { attemptRepository } from '@/infrastructure/quiz/AttemptRepository';
import { crosswordResultRepository } from '@/infrastructure/crossword/CrosswordRepository';
import { wordSearchResultRepository } from '@/infrastructure/word-search/WordSearchRepository';
import { flashcardReviewRepository } from '@/infrastructure/flashcards/FlashcardReviewRepository';
import { caseRunRepository } from '@/infrastructure/case-studies/CaseRunRepository';
import { videoWatchSessionRepository } from '@/infrastructure/video-player/VideoWatchSessionRepository';
import { habitLogRepository } from '@/infrastructure/habits/HabitLogRepository';
import { habitRepository } from '@/infrastructure/habits/HabitRepository';
import { reflectionRepository } from '@/infrastructure/spiritual-notebook/ReflectionRepository';
import { communityPostRepository } from '@/infrastructure/community/CommunityPostRepository';
import { communityReplyRepository } from '@/infrastructure/community/CommunityReplyRepository';
import {
  StudentActivityService,
  type ActivityResult,
  type ActivityScopeInput,
  type StudentActivityServiceDeps,
} from '@/application/formation/StudentActivityService.core';

export {
  StudentActivityService,
  type ActivityResult,
  type ActivityScopeInput,
  type StudentActivityServiceDeps,
};

export const studentActivityService = new StudentActivityService({
  formatorService,
  progressRepository,
  lessonRepository,
  attemptRepository,
  crosswordResultRepository,
  wordSearchResultRepository,
  flashcardReviewRepository,
  caseRunRepository,
  videoWatchSessionRepository,
  habitLogRepository,
  habitRepository,
  reflectionRepository,
  communityPostRepository,
  communityReplyRepository,
});
