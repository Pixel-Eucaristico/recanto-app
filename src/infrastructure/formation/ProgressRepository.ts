import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { LessonProgress } from '@/domain/formation/types';
import { Progress } from '@/domain/formation/entities/Progress';

export interface IProgressRepository {
  findByUserAndLesson(userId: string, lessonId: string): Promise<LessonProgress | null>;
  findByUserAndTrack(userId: string, trackId: string): Promise<LessonProgress[]>;
  findByUser(userId: string): Promise<LessonProgress[]>;
  upsert(
    userId: string,
    lessonId: string,
    data: Partial<Omit<LessonProgress, 'id' | 'user_id' | 'lesson_id'>>,
  ): Promise<LessonProgress>;
  getOrCreate(
    userId: string,
    lessonId: string,
    moduleId: string,
    trackId: string,
  ): Promise<LessonProgress>;
  subscribe(userId: string, lessonId: string, cb: (p: LessonProgress | null) => void): () => void;
}

function progressId(userId: string, lessonId: string): string {
  return `${userId}_${lessonId}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export interface ProgressRepositoryOps {
  get(id: string): Promise<Record<string, unknown> | null>;
  findByField(
    field: string,
    value: unknown,
  ): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  findByUserAndTrack(
    userId: string,
    trackId: string,
  ): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  findByTrackIn(batch: string[]): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  update(id: string, payload: Record<string, unknown>): Promise<void>;
  set(id: string, payload: Record<string, unknown>): Promise<void>;
  subscribe(
    id: string,
    cb: (doc: { id: string; data: Record<string, unknown> } | null) => void,
  ): () => void;
}

const COLLECTION_NAME = 'formation_progress';

const defaultProgressOps: ProgressRepositoryOps = {
  get: async (id) => {
    const snap = await getDoc(doc(db, COLLECTION_NAME, id));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  findByField: async (field, value) => {
    const q = query(collection(db, COLLECTION_NAME), where(field, '==', value));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  },
  findByUserAndTrack: async (userId, trackId) => {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('user_id', '==', userId),
      where('track_id', '==', trackId),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  },
  findByTrackIn: async (batch) => {
    const q = query(collection(db, COLLECTION_NAME), where('track_id', 'in', batch));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  },
  update: async (id, payload) => {
    await updateDoc(doc(db, COLLECTION_NAME, id), payload);
  },
  set: async (id, payload) => {
    await setDoc(doc(db, COLLECTION_NAME, id), payload);
  },
  subscribe: (id, cb) =>
    onSnapshot(doc(db, COLLECTION_NAME, id), (snap) => {
      cb(snap.exists() ? { id: snap.id, data: snap.data() as Record<string, unknown> } : null);
    }),
};

export class FirebaseProgressRepository implements IProgressRepository {
  constructor(private readonly ops: ProgressRepositoryOps = defaultProgressOps) {}

  async findByUserAndLesson(userId: string, lessonId: string): Promise<LessonProgress | null> {
    const data = await this.ops.get(progressId(userId, lessonId));
    if (!data) return null;
    return { id: progressId(userId, lessonId), ...data } as LessonProgress;
  }

  async findByUserAndTrack(userId: string, trackId: string): Promise<LessonProgress[]> {
    const docs = await this.ops.findByUserAndTrack(userId, trackId);
    return docs.map((d) => ({ id: d.id, ...d.data }) as LessonProgress);
  }

  async findByUser(userId: string): Promise<LessonProgress[]> {
    const docs = await this.ops.findByField('user_id', userId);
    return docs.map((d) => ({ id: d.id, ...d.data }) as LessonProgress);
  }

  /** Lista progresses de uma trilha (todos alunos). Usado por formador. */
  async findByTrack(trackId: string): Promise<LessonProgress[]> {
    const docs = await this.ops.findByField('track_id', trackId);
    return docs.map((d) => ({ id: d.id, ...d.data }) as LessonProgress);
  }

  /** Lista progresses de várias trilhas (todos alunos). Usado por formador. */
  async findByTracks(trackIds: string[]): Promise<LessonProgress[]> {
    if (trackIds.length === 0) return [];
    // Firestore in-array max 30 — se ultrapassar, faz batches
    const batches: string[][] = [];
    for (let i = 0; i < trackIds.length; i += 30) batches.push(trackIds.slice(i, i + 30));
    const results: LessonProgress[] = [];
    for (const batch of batches) {
      const docs = await this.ops.findByTrackIn(batch);
      results.push(...docs.map((d) => ({ id: d.id, ...d.data }) as LessonProgress));
    }
    return results;
  }

  async upsert(
    userId: string,
    lessonId: string,
    data: Partial<Omit<LessonProgress, 'id' | 'user_id' | 'lesson_id'>>,
  ): Promise<LessonProgress> {
    const docKey = progressId(userId, lessonId);
    const payload = stripUndefined({ ...data, updated_at: new Date().toISOString() });
    await this.ops.update(docKey, payload).catch(async () => {
      await this.ops.set(docKey, { user_id: userId, lesson_id: lessonId, ...payload });
    });
    const snapData = await this.ops.get(docKey);
    return { id: docKey, ...(snapData ?? {}) } as LessonProgress;
  }

  async getOrCreate(
    userId: string,
    lessonId: string,
    moduleId: string,
    trackId: string,
  ): Promise<LessonProgress> {
    const existing = await this.findByUserAndLesson(userId, lessonId);
    if (existing) return existing;

    const initial = Progress.initial(userId, lessonId, moduleId, trackId);
    const docKey = progressId(userId, lessonId);
    await this.ops.set(docKey, initial as unknown as Record<string, unknown>);
    return { id: docKey, ...initial };
  }

  /** Listener real-time — notifica sempre que o doc muda. Retorna unsubscribe. */
  subscribe(userId: string, lessonId: string, cb: (p: LessonProgress | null) => void): () => void {
    return this.ops.subscribe(progressId(userId, lessonId), (snap) => {
      if (!snap) {
        cb(null);
        return;
      }
      cb({ id: snap.id, ...snap.data } as LessonProgress);
    });
  }
}

export const progressRepository = new FirebaseProgressRepository();
