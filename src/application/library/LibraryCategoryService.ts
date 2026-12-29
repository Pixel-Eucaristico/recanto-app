import { bookCategoryRepository } from '@/infrastructure/library/BookCategoryRepository';
import {
  LibraryCategoryService,
  type BookCategoryRepo,
  type SaveCategoryInput,
} from './LibraryCategoryService.core';

export { LibraryCategoryService, type BookCategoryRepo, type SaveCategoryInput };

export const libraryCategoryService = new LibraryCategoryService(bookCategoryRepository);
