import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import { StudentMindMap } from '@/domain/mind-maps/types';

export interface IStudentMindMapRepository {
  findByUserAndTemplate(userId: string, templateId: string): Promise<StudentMindMap | null>;
  upsert(data: Omit<StudentMindMap, 'id'>): Promise<StudentMindMap>;
}

function docId(userId: string, templateId: string): string {
  return `${userId}_${templateId}`;
}

export interface StudentMindMapOps {
  get(id: string): Promise<Record<string, unknown> | null>;
  setMerge(id: string, payload: Record<string, unknown>): Promise<void>;
}

const defaultStudentMindMapOps: StudentMindMapOps = {
  get: async (id) => {
    const snap = await getDoc(doc(db, 'student_mind_maps', id));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  setMerge: async (id, payload) => {
    await setDoc(doc(db, 'student_mind_maps', id), payload, { merge: true });
  },
};

export class FirebaseStudentMindMapRepository implements IStudentMindMapRepository {
  constructor(private readonly ops: StudentMindMapOps = defaultStudentMindMapOps) {}

  async findByUserAndTemplate(userId: string, templateId: string): Promise<StudentMindMap | null> {
    const id = docId(userId, templateId);
    const data = await this.ops.get(id);
    if (!data) return null;
    return { id, ...data } as StudentMindMap;
  }

  async upsert(data: Omit<StudentMindMap, 'id'>): Promise<StudentMindMap> {
    const id = docId(data.user_id, data.template_id);
    await this.ops.setMerge(id, { ...data, updated_at: new Date().toISOString() });
    return { id, ...data };
  }
}

export const studentMindMapRepository = new FirebaseStudentMindMapRepository();
