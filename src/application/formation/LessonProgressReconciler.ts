import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { reflectionService } from '@/application/spiritual-notebook/ReflectionService';
import { quizService } from '@/application/quiz/QuizService';
import { communityPostRepository } from '@/infrastructure/community/CommunityPostRepository';
import { crosswordService } from '@/application/crossword/CrosswordService';
import { wordSearchService } from '@/application/word-search/WordSearchService';
import { flashcardService } from '@/application/flashcards/FlashcardService';
import { caseStudyService } from '@/application/case-studies/CaseStudyService';
import { mindMapService } from '@/application/mind-maps/MindMapService';
import { studentMindMapRepository } from '@/infrastructure/mind-maps/StudentMindMapRepository';
import {
  LessonProgressReconciler,
  type LessonProgressReconcilerDeps,
  type ReconcileResult,
} from '@/application/formation/LessonProgressReconciler.core';

export { LessonProgressReconciler, type LessonProgressReconcilerDeps, type ReconcileResult };

export const lessonProgressReconciler = new LessonProgressReconciler({
  progress: progressRepository,
  reflection: reflectionService,
  quiz: quizService,
  communityPost: communityPostRepository,
  crossword: crosswordService,
  wordSearch: wordSearchService,
  flashcard: flashcardService,
  caseStudy: caseStudyService,
  mindMap: mindMapService,
  studentMindMap: studentMindMapRepository,
});
