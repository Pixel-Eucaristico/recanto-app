import {
  doc,
  addDoc,
  updateDoc,
  getDocs,
  getCountFromServer,
  query,
  where,
  collection,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { VideoWatchSession } from '@/domain/video-player/types';

const COLLECTION = 'video_watch_sessions';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

export interface VideoWatchSessionOps {
  add(payload: Record<string, unknown>): Promise<string>;
  update(id: string, payload: Record<string, unknown>): Promise<void>;
  findByUserAndLesson(userId: string, lessonId: string): Promise<VideoWatchSession[]>;
  findByUser(userId: string): Promise<VideoWatchSession[]>;
  countByUserAndLesson(userId: string, lessonId: string): Promise<number>;
}

const defaultVideoWatchSessionOps: VideoWatchSessionOps = {
  add: async (payload) => {
    const ref = await addDoc(collection(db, COLLECTION), payload);
    return ref.id;
  },
  update: async (id, payload) => {
    await updateDoc(doc(db, COLLECTION, id), payload);
  },
  findByUserAndLesson: async (userId, lessonId) => {
    const snap = await getDocs(
      query(
        collection(db, COLLECTION),
        where('user_id', '==', userId),
        where('lesson_id', '==', lessonId),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VideoWatchSession, 'id'>) }));
  },
  findByUser: async (userId) => {
    const snap = await getDocs(query(collection(db, COLLECTION), where('user_id', '==', userId)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<VideoWatchSession, 'id'>),
    }));
  },
  countByUserAndLesson: async (userId, lessonId) => {
    const snap = await getCountFromServer(
      query(
        collection(db, COLLECTION),
        where('user_id', '==', userId),
        where('lesson_id', '==', lessonId),
      ),
    );
    return snap.data().count;
  },
};

export class VideoWatchSessionRepository {
  constructor(private readonly ops: VideoWatchSessionOps = defaultVideoWatchSessionOps) {}

  async start(input: Omit<VideoWatchSession, 'id' | 'ended_at'>): Promise<VideoWatchSession> {
    const id = await this.ops.add(stripUndefined({ ...input }));
    return { id, ...input };
  }

  async update(id: string, patch: Partial<Omit<VideoWatchSession, 'id'>>): Promise<void> {
    await this.ops.update(id, stripUndefined(patch));
  }

  async end(
    id: string,
    finalState: { max_position_seconds: number; seconds_watched: number },
  ): Promise<void> {
    await this.ops.update(id, {
      ...finalState,
      ended_at: new Date().toISOString(),
    });
  }

  async findByUserAndLesson(userId: string, lessonId: string): Promise<VideoWatchSession[]> {
    return this.ops.findByUserAndLesson(userId, lessonId);
  }

  /** Todas as sessões de vídeo do aluno — histórico do formador. */
  async findByUser(userId: string): Promise<VideoWatchSession[]> {
    const all = await this.ops.findByUser(userId);
    return all.sort((a, b) => b.started_at.localeCompare(a.started_at));
  }

  async countByUserAndLesson(userId: string, lessonId: string): Promise<number> {
    return this.ops.countByUserAndLesson(userId, lessonId);
  }
}

export const videoWatchSessionRepository = new VideoWatchSessionRepository();
