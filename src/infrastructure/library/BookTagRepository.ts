import {
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { BookTag, TagColor } from '@/domain/library/types';

const COLLECTION = 'book_tags';

export interface BookTagOps {
  add(data: Omit<BookTag, 'id'>): Promise<string>;
  update(id: string, payload: Record<string, unknown>): Promise<void>;
  remove(id: string): Promise<void>;
  findByUserAndBook(userId: string, bookId: string): Promise<BookTag[]>;
}

const defaultBookTagOps: BookTagOps = {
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
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookTag);
  },
};

export class BookTagRepository {
  constructor(private readonly ops: BookTagOps = defaultBookTagOps) {}

  async add(
    userId: string,
    bookId: string,
    chapterOrder: number,
    text: string,
    color: TagColor,
    ref?: string,
  ): Promise<BookTag> {
    const now = new Date().toISOString();
    const data: Omit<BookTag, 'id'> = {
      user_id: userId,
      book_id: bookId,
      chapter_order: chapterOrder,
      text,
      color,
      created_at: now,
      ...(ref ? { ref } : {}),
    };
    const id = await this.ops.add(data);
    return { id, ...data };
  }

  async update(id: string, text: string, color: TagColor): Promise<void> {
    await this.ops.update(id, { text, color });
  }

  async remove(id: string): Promise<void> {
    await this.ops.remove(id);
  }

  async findByUserAndBook(userId: string, bookId: string): Promise<BookTag[]> {
    const list = await this.ops.findByUserAndBook(userId, bookId);
    return [...list].sort((a, b) => {
      if (a.chapter_order !== b.chapter_order) return a.chapter_order - b.chapter_order;
      return a.created_at.localeCompare(b.created_at);
    });
  }
}

export const bookTagRepository = new BookTagRepository();
