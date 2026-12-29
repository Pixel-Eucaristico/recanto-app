import {
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { BookComment } from '@/domain/library/types';

const COLLECTION = 'book_comments';

export interface BookCommentOps {
  add(data: Omit<BookComment, 'id'>): Promise<string>;
  update(id: string, payload: Record<string, unknown>): Promise<void>;
  remove(id: string): Promise<void>;
  findByUserAndBook(userId: string, bookId: string): Promise<BookComment[]>;
  findByUser(userId: string, limitCount: number): Promise<BookComment[]>;
}

const defaultBookCommentOps: BookCommentOps = {
  add: async (data) => {
    const docRef = await addDoc(collection(db, COLLECTION), data);
    return docRef.id;
  },
  update: async (id, payload) => {
    await updateDoc(doc(db, COLLECTION, id), payload);
  },
  remove: async (id) => {
    await deleteDoc(doc(db, COLLECTION, id));
  },
  findByUserAndBook: async (userId, bookId) => {
    const q = query(
      collection(db, COLLECTION),
      where('user_id', '==', userId),
      where('book_id', '==', bookId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookComment);
  },
  findByUser: async (userId, limitCount) => {
    const q = query(
      collection(db, COLLECTION),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(limitCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookComment);
  },
};

export class BookCommentRepository {
  constructor(private readonly ops: BookCommentOps = defaultBookCommentOps) {}

  async add(userId: string, bookId: string, ref: string, text: string): Promise<BookComment> {
    const now = new Date().toISOString();
    const data: Omit<BookComment, 'id'> = {
      user_id: userId,
      book_id: bookId,
      ref,
      text,
      created_at: now,
    };
    const id = await this.ops.add(data);
    return { id, ...data };
  }

  async update(id: string, text: string): Promise<void> {
    await this.ops.update(id, { text, updated_at: new Date().toISOString() });
  }

  async remove(id: string): Promise<void> {
    await this.ops.remove(id);
  }

  async findByUserAndBook(userId: string, bookId: string): Promise<BookComment[]> {
    return this.ops.findByUserAndBook(userId, bookId);
  }

  /** Comentários do usuário, mais recentes primeiro. Ver nota de teto em BookHighlightRepository. */
  async findByUser(userId: string, limitCount = 50): Promise<BookComment[]> {
    return this.ops.findByUser(userId, limitCount);
  }
}

export const bookCommentRepository = new BookCommentRepository();
