import {
  doc,
  getDoc,
  setDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  collection,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { PollVote } from '@/domain/community/types';
import { PollEntity } from '@/domain/community/entities/Poll';

const COLLECTION = 'community_poll_votes';

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

export interface PollVoteOps {
  set(id: string, payload: Record<string, unknown>): Promise<void>;
  get(id: string): Promise<PollVote | null>;
  listByPoll(pollId: string): Promise<PollVote[]>;
  subscribeToPoll(pollId: string, cb: (votes: PollVote[]) => void): () => void;
}

const defaultPollVoteOps: PollVoteOps = {
  set: async (id, payload) => {
    await setDoc(doc(db, COLLECTION, id), payload);
  },
  get: async (id) => {
    const snap = await getDoc(doc(db, COLLECTION, id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<PollVote, 'id'>) };
  },
  listByPoll: async (pollId) => {
    const snap = await getDocs(query(collection(db, COLLECTION), where('poll_id', '==', pollId)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PollVote, 'id'>) }));
  },
  subscribeToPoll: (pollId, cb) =>
    onSnapshot(query(collection(db, COLLECTION), where('poll_id', '==', pollId)), (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PollVote, 'id'>) })));
    }),
};

export class PollVoteRepository {
  constructor(private readonly ops: PollVoteOps = defaultPollVoteOps) {}

  /** Upsert — 1 voto por (poll, user). Chamar novamente troca a opção. */
  async castVote(pollId: string, userId: string, optionId: string): Promise<PollVote> {
    const id = PollEntity.voteId(pollId, userId);
    const payload: Omit<PollVote, 'id'> = {
      poll_id: pollId,
      option_id: optionId,
      user_id: userId,
      voted_at: new Date().toISOString(),
    };
    await this.ops.set(id, stripUndefined(payload));
    return { id, ...payload };
  }

  async findByUser(pollId: string, userId: string): Promise<PollVote | null> {
    const id = PollEntity.voteId(pollId, userId);
    return this.ops.get(id);
  }

  async listByPoll(pollId: string): Promise<PollVote[]> {
    return this.ops.listByPoll(pollId);
  }

  /** Listener real-time — retorna unsubscribe. */
  subscribeToPoll(pollId: string, cb: (votes: PollVote[]) => void): () => void {
    return this.ops.subscribeToPoll(pollId, cb);
  }
}

export const pollVoteRepository = new PollVoteRepository();
