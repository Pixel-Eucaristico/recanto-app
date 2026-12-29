import {
  doc,
  addDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { BookHighlight, HighlightColor } from '@/domain/library/types';

const COLLECTION = 'book_highlights';

export interface BookHighlightOps {
  add(data: Omit<BookHighlight, 'id'>): Promise<string>;
  remove(id: string): Promise<void>;
  findByUserAndBook(userId: string, bookId: string): Promise<BookHighlight[]>;
  findByUser(userId: string, limitCount: number): Promise<BookHighlight[]>;
}

const defaultBookHighlightOps: BookHighlightOps = {
  add: async (data) => {
    const docRef = await addDoc(collection(db, COLLECTION), data);
    return docRef.id;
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
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookHighlight);
  },
  findByUser: async (userId, limitCount) => {
    const q = query(
      collection(db, COLLECTION),
      where('user_id', '==', userId),
      orderBy('created_at', 'desc'),
      limit(limitCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as BookHighlight);
  },
};

export class BookHighlightRepository {
  constructor(private readonly ops: BookHighlightOps = defaultBookHighlightOps) {}

  async add(
    userId: string,
    bookId: string,
    ref: string,
    color: HighlightColor,
    selectedText?: string,
    occurrenceIndex?: number,
  ): Promise<BookHighlight> {
    const now = new Date().toISOString();
    const data: Omit<BookHighlight, 'id'> = {
      user_id: userId,
      book_id: bookId,
      ref,
      color,
      created_at: now,
      ...(selectedText ? { selected_text: selectedText } : {}),
      ...(occurrenceIndex && occurrenceIndex > 0 ? { occurrence_index: occurrenceIndex } : {}),
    };
    const id = await this.ops.add(data);
    return { id, ...data };
  }

  async remove(id: string): Promise<void> {
    await this.ops.remove(id);
  }

  async findByUserAndBook(userId: string, bookId: string): Promise<BookHighlight[]> {
    return this.ops.findByUserAndBook(userId, bookId);
  }

  /**
   * Destaques do usuário, mais recentes primeiro.
   *
   * `limitCount` não é opcional na prática: a Jornada mostra 5 itens e, sem teto,
   * baixava a coleção inteira do leitor a cada visita — milhares de docs para
   * exibir cinco.
   */
  async findByUser(userId: string, limitCount = 50): Promise<BookHighlight[]> {
    return this.ops.findByUser(userId, limitCount);
  }
}

export const bookHighlightRepository = new BookHighlightRepository();
