import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  WhereFilterOp,
  QueryConstraint,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/shared/firebase/firebaseClient';
import {
  stripUndefined,
  serializeRepositoryPayload,
  deserializeRepositoryDoc,
  type WithId,
} from './BaseRepository.core';

export type { WithId };

export interface QueryFilter {
  field: string;
  operator: WhereFilterOp;
  value: unknown;
}

export interface IBaseRepository<T extends WithId> {
  create(data: Omit<T, 'id'>): Promise<T>;
  get(id: string): Promise<T | null>;
  list(): Promise<T[]>;
  update(id: string, data: Partial<Omit<T, 'id'>>): Promise<T | null>;
  delete(id: string): Promise<void>;
  queryByFilters(filters: QueryFilter[]): Promise<T[]>;
}

export interface BaseRepositoryOps {
  create(collectionName: string, payload: Record<string, unknown>): Promise<string>;
  get(collectionName: string, id: string): Promise<Record<string, unknown> | null>;
  list(
    collectionName: string,
    orderByField?: string,
    direction?: 'asc' | 'desc',
  ): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  update(collectionName: string, id: string, payload: Record<string, unknown>): Promise<void>;
  delete(collectionName: string, id: string): Promise<void>;
  queryByFilters(
    collectionName: string,
    filters: QueryFilter[],
    opts?: { orderByField?: string; direction?: 'asc' | 'desc'; limitCount?: number },
  ): Promise<Array<{ id: string; data: Record<string, unknown> }>>;
  onSnapshot(
    collectionName: string,
    callback: (docs: Array<{ id: string; data: Record<string, unknown> }>) => void,
    filters?: QueryFilter[],
  ): () => void;
}

export const defaultBaseRepositoryOps: BaseRepositoryOps = {
  create: async (collectionName, payload) => {
    const ref = await addDoc(collection(db, collectionName), payload);
    return ref.id;
  },
  get: async (collectionName, id) => {
    const snap = await getDoc(doc(db, collectionName, id));
    return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  },
  list: async (collectionName, orderByField, direction = 'asc') => {
    const constraints: QueryConstraint[] = orderByField ? [orderBy(orderByField, direction)] : [];
    const snap = await getDocs(query(collection(db, collectionName), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  },
  update: async (collectionName, id, payload) => {
    await updateDoc(doc(db, collectionName, id), payload);
  },
  delete: async (collectionName, id) => {
    await deleteDoc(doc(db, collectionName, id));
  },
  queryByFilters: async (collectionName, filters, opts) => {
    const constraints: QueryConstraint[] = filters.map((f) => where(f.field, f.operator, f.value));
    if (opts?.orderByField) constraints.push(orderBy(opts.orderByField, opts.direction ?? 'asc'));
    if (opts?.limitCount) constraints.push(limit(opts.limitCount));
    const snap = await getDocs(query(collection(db, collectionName), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> }));
  },
  onSnapshot: (collectionName, callback, filters) => {
    const constraints: QueryConstraint[] = (filters ?? []).map((f) =>
      where(f.field, f.operator, f.value),
    );
    return onSnapshot(query(collection(db, collectionName), ...constraints), (snap) => {
      callback(snap.docs.map((d) => ({ id: d.id, data: d.data() as Record<string, unknown> })));
    });
  },
};

export class BaseRepository<T extends WithId> implements IBaseRepository<T> {
  protected readonly collectionName: string;
  protected readonly ops: BaseRepositoryOps;

  constructor(collectionName: string, ops: BaseRepositoryOps = defaultBaseRepositoryOps) {
    this.collectionName = collectionName;
    this.ops = ops;
  }

  protected col() {
    return collection(db, this.collectionName);
  }

  protected docRef(id: string) {
    return doc(db, this.collectionName, id);
  }

  protected serialize(data: Omit<T, 'id'>): Record<string, unknown> {
    return serializeRepositoryPayload(data as Record<string, unknown>);
  }

  protected deserialize(id: string, data: Record<string, unknown>): T {
    return deserializeRepositoryDoc<T>(id, data);
  }

  async create(data: Omit<T, 'id'>): Promise<T> {
    const payload = this.serialize(data);
    const id = await this.ops.create(this.collectionName, payload);
    return this.deserialize(id, payload);
  }

  async get(id: string): Promise<T | null> {
    const found = await this.ops.get(this.collectionName, id);
    if (!found) return null;
    return this.deserialize(id, found);
  }

  async list(orderByField?: string, direction: 'asc' | 'desc' = 'asc'): Promise<T[]> {
    const docs = await this.ops.list(this.collectionName, orderByField, direction);
    return docs.map((d) => this.deserialize(d.id, d.data));
  }

  async update(id: string, data: Partial<Omit<T, 'id'>>): Promise<T | null> {
    const payload = stripUndefined({ ...data, updated_at: new Date().toISOString() });
    await this.ops.update(this.collectionName, id, payload);
    return this.get(id);
  }

  async delete(id: string): Promise<void> {
    await this.ops.delete(this.collectionName, id);
  }

  async queryByFilters(
    filters: QueryFilter[],
    opts?: { orderByField?: string; direction?: 'asc' | 'desc'; limitCount?: number },
  ): Promise<T[]> {
    const docs = await this.ops.queryByFilters(this.collectionName, filters, opts);
    return docs.map((d) => this.deserialize(d.id, d.data));
  }

  onSnapshot(callback: (items: T[]) => void, filters?: QueryFilter[]): () => void {
    return this.ops.onSnapshot(
      this.collectionName,
      (docs) => callback(docs.map((d) => this.deserialize(d.id, d.data))),
      filters,
    );
  }
}
