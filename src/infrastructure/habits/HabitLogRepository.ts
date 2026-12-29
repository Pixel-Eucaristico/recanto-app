import {
  doc,
  getDoc,
  setDoc,
  getDocs,
  query,
  where,
  collection,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { HabitLog } from '@/domain/habits/types';

const COLLECTION = 'habit_logs';

function logId(habitId: string, userId: string, dateKey: string): string {
  return `${habitId}_${userId}_${dateKey}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

export interface HabitLogOps {
  set(id: string, payload: Record<string, unknown>): Promise<void>;
  delete(id: string): Promise<void>;
  findByUserAndHabit(userId: string, habitId: string): Promise<HabitLog[]>;
  findByUser(userId: string): Promise<HabitLog[]>;
  exists(id: string): Promise<boolean>;
}

const defaultHabitLogOps: HabitLogOps = {
  set: async (id, payload) => {
    await setDoc(doc(db, COLLECTION, id), payload);
  },
  delete: async (id) => {
    await deleteDoc(doc(db, COLLECTION, id));
  },
  findByUserAndHabit: async (userId, habitId) => {
    const snap = await getDocs(
      query(
        collection(db, COLLECTION),
        where('user_id', '==', userId),
        where('habit_id', '==', habitId),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HabitLog, 'id'>) }));
  },
  findByUser: async (userId) => {
    const snap = await getDocs(query(collection(db, COLLECTION), where('user_id', '==', userId)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HabitLog, 'id'>) }));
  },
  exists: async (id) => {
    const snap = await getDoc(doc(db, COLLECTION, id));
    return snap.exists();
  },
};

export class HabitLogRepository {
  constructor(private readonly ops: HabitLogOps = defaultHabitLogOps) {}

  /** Upsert — 1 log por (habit, user, date). Retorna o log. */
  async log(habitId: string, userId: string, dateKey: string): Promise<HabitLog> {
    const id = logId(habitId, userId, dateKey);
    const payload: Omit<HabitLog, 'id'> = {
      user_id: userId,
      habit_id: habitId,
      log_date: dateKey,
      logged_at: new Date().toISOString(),
    };
    await this.ops.set(id, stripUndefined(payload));
    return { id, ...payload };
  }

  async unlog(habitId: string, userId: string, dateKey: string): Promise<void> {
    const id = logId(habitId, userId, dateKey);
    await this.ops.delete(id);
  }

  async findByUserAndHabit(userId: string, habitId: string): Promise<HabitLog[]> {
    return this.ops.findByUserAndHabit(userId, habitId);
  }

  async findByUser(userId: string): Promise<HabitLog[]> {
    return this.ops.findByUser(userId);
  }

  async checkLogged(habitId: string, userId: string, dateKey: string): Promise<boolean> {
    const id = logId(habitId, userId, dateKey);
    return this.ops.exists(id);
  }
}

export const habitLogRepository = new HabitLogRepository();
