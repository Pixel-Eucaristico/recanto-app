import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  addDoc,
  collection,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { BookChapter } from '@/domain/library/types';

const COLLECTION = 'library_book_chapters';

/**
 * ID determinístico — usado APENAS pra lookups legados.
 * Criação nova usa addDoc (auto-ID) pra evitar colisões após migration de orders.
 */
function chapterId(bookId: string, order: number): string {
  return `${bookId}_${String(order).padStart(4, '0')}`;
}

/** Remove undefined recursivamente — Firestore rejeita undefined em qualquer nível (top + nested). */
function deepStripUndefined(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (Array.isArray(value)) {
    return value.map((v) => deepStripUndefined(v)).filter((v) => v !== undefined);
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = deepStripUndefined(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  }
  return value;
}

export interface BookChapterOps {
  get(id: string): Promise<Omit<BookChapter, 'id'> | null>;
  set(id: string, payload: Record<string, unknown>, merge?: boolean): Promise<void>;
  add(payload: Record<string, unknown>): Promise<string>;
  findByBook(bookId: string): Promise<BookChapter[]>;
  findIdsByBookAndOrder(bookId: string, order: number): Promise<string[]>;
  findIdsByBook(bookId: string): Promise<string[]>;
  deleteById(id: string): Promise<void>;
}

const defaultBookChapterOps: BookChapterOps = {
  get: async (id) => {
    const snap = await getDoc(doc(db, COLLECTION, id));
    return snap.exists() ? (snap.data() as Omit<BookChapter, 'id'>) : null;
  },
  set: async (id, payload, merge = false) => {
    await setDoc(doc(db, COLLECTION, id), payload, { merge });
  },
  add: async (payload) => {
    const docRef = await addDoc(collection(db, COLLECTION), payload);
    return docRef.id;
  },
  findByBook: async (bookId) => {
    const snap = await getDocs(query(collection(db, COLLECTION), where('book_id', '==', bookId)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookChapter, 'id'>) }));
  },
  findIdsByBookAndOrder: async (bookId, order) => {
    const snap = await getDocs(
      query(
        collection(db, COLLECTION),
        where('book_id', '==', bookId),
        where('order', '==', order),
      ),
    );
    return snap.docs.map((d) => d.id);
  },
  findIdsByBook: async (bookId) => {
    const snap = await getDocs(query(collection(db, COLLECTION), where('book_id', '==', bookId)));
    return snap.docs.map((d) => d.id);
  },
  deleteById: async (id) => {
    await deleteDoc(doc(db, COLLECTION, id));
  },
};

export class BookChapterRepository {
  constructor(private readonly ops: BookChapterOps = defaultBookChapterOps) {}

  /**
   * Cria/atualiza capítulo.
   * - Update: re-usa `chapter.id` (preserva ID após migration de orders)
   * - Create: usa `addDoc` (Firestore gera ID único — sem colisão com docs existentes)
   */
  async upsert(chapter: BookChapter): Promise<BookChapter> {
    const now = new Date().toISOString();

    if (chapter.id && chapter.id.length > 0) {
      // UPDATE: ID existente, preserva
      const payload = deepStripUndefined({
        ...chapter,
        updated_at: now,
      }) as Record<string, unknown>;
      await this.ops.set(chapter.id, payload);
      return { ...chapter };
    }

    // CREATE: Firestore gera ID auto — evita colisão com IDs determinísticos legados
    const { id: _omit, ...rest } = chapter;
    const payload = deepStripUndefined({
      ...rest,
      updated_at: now,
    }) as Record<string, unknown>;
    const docId = await this.ops.add(payload);
    // Atualiza o doc com seu próprio id (mantém consistência: data.id === doc.id)
    await this.ops.set(docId, { ...payload, id: docId }, true);
    return { ...chapter, id: docId };
  }

  async get(bookId: string, order: number): Promise<BookChapter | null> {
    const id = chapterId(bookId, order);
    const data = await this.ops.get(id);
    if (!data) return null;
    return { id, ...data };
  }

  async findByBook(bookId: string): Promise<BookChapter[]> {
    const list = await this.ops.findByBook(bookId);
    return [...list].sort((a, b) => a.order - b.order);
  }

  /**
   * Apaga capítulo pelo `(book_id, order)` atual.
   * Procura o doc real via query — IDs são determinísticos com order ANTIGO,
   * que pode ter sido alterado por migration. Buscar o doc atual pelo campo `order`
   * é mais seguro que recomputar o ID.
   */
  async delete(bookId: string, order: number): Promise<void> {
    // Tenta primeiro pelo ID determinístico (caso comum: order original)
    const determId = chapterId(bookId, order);
    const determData = await this.ops.get(determId);
    if (determData && determData.order === order) {
      await this.ops.deleteById(determId);
      return;
    }
    // Fallback: query por book_id + order (caso ID dessincronizou após migration)
    const ids = await this.ops.findIdsByBookAndOrder(bookId, order);
    await Promise.all(ids.map((id) => this.ops.deleteById(id)));
  }

  /** Apaga capítulo pelo ID do documento (mais confiável quando ID conhecido). */
  async deleteById(id: string): Promise<void> {
    await this.ops.deleteById(id);
  }

  async deleteAllByBook(bookId: string): Promise<void> {
    const ids = await this.ops.findIdsByBook(bookId);
    await Promise.all(ids.map((id) => this.ops.deleteById(id)));
  }
}

export const bookChapterRepository = new BookChapterRepository();
