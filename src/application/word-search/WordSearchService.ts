import {
  wordSearchRepository,
  wordSearchResultRepository,
} from '@/infrastructure/word-search/WordSearchRepository';
import {
  WordSearchService,
  type SaveResultInput,
  type SaveResultOutput,
} from './WordSearchService.core';

export { WordSearchService, type SaveResultInput, type SaveResultOutput };

export const wordSearchService = new WordSearchService(
  wordSearchRepository,
  wordSearchResultRepository,
);
