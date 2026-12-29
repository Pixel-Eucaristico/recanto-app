import { bookRepository } from '@/infrastructure/library/BookRepository';
import { bookChapterRepository } from '@/infrastructure/library/BookChapterRepository';
import { libraryCategoryService } from './LibraryCategoryService';
import {
  LibraryService,
  type ImportBookInput,
  type LibraryServiceDeps,
  type SaveBookInput,
  type SaveCategoryInput,
  type SaveChapterInput,
} from './LibraryService.core';

export {
  LibraryService,
  type ImportBookInput,
  type LibraryServiceDeps,
  type SaveBookInput,
  type SaveCategoryInput,
  type SaveChapterInput,
};

export const libraryService = new LibraryService({
  books: bookRepository,
  chapters: bookChapterRepository,
  categories: libraryCategoryService,
});
