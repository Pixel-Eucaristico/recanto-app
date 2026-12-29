import { quizRepository } from '@/infrastructure/quiz/QuizRepository';
import { attemptRepository } from '@/infrastructure/quiz/AttemptRepository';
import { QuizService, type SubmitAttemptInput, type SubmitAttemptResult } from './QuizService.core';

export { QuizService, type SubmitAttemptInput, type SubmitAttemptResult };

export const quizService = new QuizService(quizRepository, attemptRepository);
