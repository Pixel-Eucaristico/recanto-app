import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteField,
  collection,
  query,
  where,
  getDocs,
  increment,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { BookReadingProgress } from '@/domain/library/types';

const COLLECTION = 'book_reading_progress';

export interface BookReadingProgressOps {
  get(id: string): Promise<Record<string, unknown> | null>;
  findByUser(userId: string): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  setMerge(id: string, data: Record<string, unknown>): Promise<void>;
  incrementField(
    id: string,
    field: 'highlights_count' | 'notes_count',
    delta: 1 | -1,
  ): Promise<void>;
}

const defaultBookReadingProgressOps: BookReadingProgressOps = {
  get: async (id) => {
    const snap = await getDoc(doc(db, COLLECTION, id));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  findByUser: async (userId) => {
    const q = query(collection(db, COLLECTION), where('user_id', '==', userId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  },
  setMerge: async (id, data) => {
    await setDoc(doc(db, COLLECTION, id), data, { merge: true });
  },
  incrementField: async (id, field, delta) => {
    await setDoc(doc(db, COLLECTION, id), { [field]: increment(delta) }, { merge: true });
  },
};

export class BookReadingProgressRepository {
  constructor(private readonly ops: BookReadingProgressOps = defaultBookReadingProgressOps) {}

  private id(userId: string, bookId: string): string {
    return `${userId}_${bookId}`;
  }

  async get(userId: string, bookId: string): Promise<BookReadingProgress | null> {
    const docId = this.id(userId, bookId);
    const data = await this.ops.get(docId);
    if (!data) return null;
    return { id: docId, ...data } as BookReadingProgress;
  }

  async findByUser(userId: string): Promise<BookReadingProgress[]> {
    const docs = await this.ops.findByUser(userId);
    return docs.map((d) => ({ id: d.id, ...d.data }) as BookReadingProgress);
  }

  async upsert(progress: Omit<BookReadingProgress, 'id'>): Promise<BookReadingProgress> {
    const docId = this.id(progress.user_id, progress.book_id);
    const now = new Date().toISOString();

    // Verifica se doc existe pra setar started_at apenas na primeira vez
    const existing = await this.ops.get(docId);
    const isNew = !existing;

    const firestoreData: Record<string, unknown> = {
      user_id: progress.user_id,
      book_id: progress.book_id,
      last_chapter_order: progress.last_chapter_order,
      percent: progress.percent,
      updated_at: now,
      last_ref: progress.last_ref !== undefined ? progress.last_ref : deleteField(),
    };

    if (isNew) {
      firestoreData.started_at = now;
      firestoreData.highlights_count = 0;
      firestoreData.notes_count = 0;
    }

    // Denormaliza título e capa se fornecidos
    if (progress.book_title) firestoreData.book_title = progress.book_title;
    if (progress.book_cover_url) firestoreData.book_cover_url = progress.book_cover_url;

    // Conclusão NÃO é automática — só seta completed_at quando explicitamente passado
    // (usuário clica "Finalizar leitura"). Antes auto-marcava ao atingir 100%.
    if (progress.completed_at !== undefined) {
      firestoreData.completed_at = progress.completed_at;
    }

    // Bookmark explícito (usuário clicou Salvar) — diferente de updatePosition automático
    if (progress.last_bookmark_at !== undefined) {
      firestoreData.last_bookmark_at = progress.last_bookmark_at;
    }

    await this.ops.setMerge(docId, firestoreData);

    const saved = await this.ops.get(docId);
    return { id: docId, ...(saved ?? {}) } as BookReadingProgress;
  }

  /** Incrementa/decrementa counter de highlights. Usa setDoc merge pra não quebrar se doc não existe. */
  async updateHighlightCount(userId: string, bookId: string, delta: 1 | -1): Promise<void> {
    await this.ops.incrementField(this.id(userId, bookId), 'highlights_count', delta);
  }

  /** Incrementa/decrementa counter de comentários. Usa setDoc merge pra não quebrar se doc não existe. */
  async updateNotesCount(userId: string, bookId: string, delta: 1 | -1): Promise<void> {
    await this.ops.incrementField(this.id(userId, bookId), 'notes_count', delta);
  }
}

export const bookReadingProgressRepository = new BookReadingProgressRepository();
