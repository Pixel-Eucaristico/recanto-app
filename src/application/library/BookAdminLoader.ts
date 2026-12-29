/**
 * Server-side only — uses Firebase Admin SDK (bypasses security rules).
 * Used only by API routes that already verified auth via verifySession().
 */
import type { Book, BookChapter } from '@/domain/library/types';
import {
  adminGetBookWithDb,
  adminListChaptersWithDb,
  type BookAdminFirestore,
} from './BookAdminLoader.core';

export type { BookAdminFirestore };

const defaultDb: BookAdminFirestore = {
  async getBookDoc(bookId: string) {
    const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
    const snap = await firestore.collection('library_books').doc(bookId).get();
    return { exists: snap.exists, id: snap.id, data: () => snap.data() };
  },
  async queryChaptersByBook(bookId: string) {
    const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
    const snap = await firestore
      .collection('library_book_chapters')
      .where('book_id', '==', bookId)
      .get();
    return snap.docs.map((d) => ({ id: d.id, data: () => d.data() }));
  },
};

export async function adminGetBook(
  bookId: string,
  db: BookAdminFirestore = defaultDb,
): Promise<Book | null> {
  return adminGetBookWithDb(bookId, db);
}

export async function adminListChapters(
  bookId: string,
  db: BookAdminFirestore = defaultDb,
): Promise<BookChapter[]> {
  return adminListChaptersWithDb(bookId, db);
}
