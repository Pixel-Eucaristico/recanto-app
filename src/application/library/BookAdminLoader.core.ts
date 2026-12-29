import type { Book, BookChapter } from '@/domain/library/types';
import { BookEntity } from '@/domain/library/entities/Book';

export interface BookAdminFirestore {
  getBookDoc(bookId: string): Promise<{ exists: boolean; id: string; data: () => unknown }>;
  queryChaptersByBook(bookId: string): Promise<Array<{ id: string; data: () => unknown }>>;
}

export async function adminGetBookWithDb(
  bookId: string,
  db: BookAdminFirestore,
): Promise<Book | null> {
  const snap = await db.getBookDoc(bookId);
  if (!snap.exists) return null;
  return { id: snap.id, ...(snap.data() as Record<string, unknown>) } as Book;
}

export async function adminListChaptersWithDb(
  bookId: string,
  db: BookAdminFirestore,
): Promise<BookChapter[]> {
  const docs = await db.queryChaptersByBook(bookId);
  const chapters = docs.map(
    (d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as BookChapter,
  );
  // Ordena por grupo (front → body → back) + order dentro do grupo
  return BookEntity.sortChapters(chapters);
}
