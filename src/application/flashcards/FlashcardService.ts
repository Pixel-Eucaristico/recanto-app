import { flashcardDeckRepository } from '@/infrastructure/flashcards/FlashcardDeckRepository';
import { flashcardReviewRepository } from '@/infrastructure/flashcards/FlashcardReviewRepository';
import {
  FlashcardService,
  type SubmitReviewInput,
  type SubmitReviewResult,
} from './FlashcardService.core';

export { FlashcardService, type SubmitReviewInput, type SubmitReviewResult };

export const flashcardService = new FlashcardService(
  flashcardDeckRepository,
  flashcardReviewRepository,
);
