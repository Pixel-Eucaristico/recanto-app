import {
  BaseRepository,
  type BaseRepositoryOps,
  type QueryFilter,
} from '@/shared/firebase/BaseRepository';
import type { Book } from '@/domain/library/types';
import { BookRepositoryCore, deserializeBookDoc } from './BookRepository.core';

export class BookRepository extends BaseRepository<Book> {
  private readonly core = new BookRepositoryCore({
    get: (id) => this.get(id),
    list: () => this.list(),
    queryByFilters: (filters, opts) => this.queryByFilters(filters as QueryFilter[], opts),
  });

  constructor(ops?: BaseRepositoryOps) {
    super('library_books', ops);
  }

  protected deserialize(id: string, data: Record<string, unknown>): Book {
    return deserializeBookDoc(id, data);
  }

  async listPublished(): Promise<Book[]> {
    return this.core.listPublished();
  }

  async listAll(): Promise<Book[]> {
    return this.core.listAll();
  }

  async findByCategory(categoryId: string): Promise<Book[]> {
    return this.core.findByCategory(categoryId);
  }

  async findByIds(ids: string[]): Promise<Book[]> {
    return this.core.findByIds(ids);
  }

  async findBySourceHash(hash: string): Promise<Book[]> {
    return this.core.findBySourceHash(hash);
  }

  async findBySourceIdentifier(identifier: string): Promise<Book[]> {
    return this.core.findBySourceIdentifier(identifier);
  }

  async findByIsbn(isbn: string): Promise<Book[]> {
    return this.core.findByIsbn(isbn);
  }

  async findByDuplicateKey(key: string): Promise<Book[]> {
    return this.core.findByDuplicateKey(key);
  }
}

export const bookRepository = new BookRepository();
