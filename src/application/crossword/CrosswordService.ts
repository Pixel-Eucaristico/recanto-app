import {
  crosswordRepository,
  crosswordResultRepository,
} from '@/infrastructure/crossword/CrosswordRepository';
import {
  CrosswordService,
  type SaveCrosswordInput,
  type SubmitCrosswordInput,
} from './CrosswordService.core';

export { CrosswordService, type SaveCrosswordInput, type SubmitCrosswordInput };

export const crosswordService = new CrosswordService(
  crosswordRepository,
  crosswordResultRepository,
);
