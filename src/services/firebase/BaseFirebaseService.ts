import { firestore } from '@/domains/auth/services/firebaseClient';
import {
  collection,
  doc,
  addDoc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  DocumentData,
  QueryConstraint,
  WhereFilterOp,
  UpdateData,
} from 'firebase/firestore';

import {
  removeUndefinedValues,
  type FirebaseServiceStore,
  type FirestoreQueryFilter,
} from './BaseFirebaseService.core';

export { removeUndefinedValues };
export type { FirebaseServiceStore, FirestoreQueryFilter };

export interface BaseFirebaseOps {
  create(
    collectionName: string,
    dataWithTimestamp: Record<string, unknown>,
  ): Promise<Record<string, unknown> & { id: string }>;
  get(collectionName: string, id: string): Promise<Record<string, unknown> | null>;
  list(
    collectionName: string,
    orderByField?: string,
    direction?: 'asc' | 'desc',
  ): Promise<Array<Record<string, unknown>>>;
  update(collectionName: string, id: string, updateData: Record<string, unknown>): Promise<void>;
  delete(collectionName: string, id: string): Promise<void>;
  queryByField(
    collectionName: string,
    field: string,
    value: unknown,
  ): Promise<Array<Record<string, unknown>>>;
  queryWithFilters(
    collectionName: string,
    filters: { field: string; operator: WhereFilterOp; value: unknown }[],
  ): Promise<Array<Record<string, unknown>>>;
  queryWithOrder(
    collectionName: string,
    orderByField: string,
    direction: 'asc' | 'desc',
    limitCount?: number,
  ): Promise<Array<Record<string, unknown>>>;
  onValueChange(
    collectionName: string,
    onData: (items: Array<Record<string, unknown>>) => void,
    onError: (error: { message?: string; code?: string }) => void,
  ): () => void;
  onQueryChange(
    collectionName: string,
    filters: { field: string; operator: WhereFilterOp; value: unknown }[],
    onData: (items: Array<Record<string, unknown>>) => void,
    onError: (error: { message?: string; code?: string }) => void,
  ): () => void;
}

export const defaultBaseFirebaseOps: BaseFirebaseOps = {
  create: async (collectionName, dataWithTimestamp) => {
    const collectionRef = collection(firestore, collectionName);
    const docRef = await addDoc(collectionRef, dataWithTimestamp);
    const dataWithId = { ...dataWithTimestamp, id: docRef.id };
    await setDoc(docRef, dataWithId);
    return dataWithId;
  },
  get: async (collectionName, id) => {
    const docRef = doc(firestore, collectionName, id);
    const snapshot = await getDoc(docRef);
    return snapshot.exists()
      ? ({ ...(snapshot.data() as Record<string, unknown>), id: snapshot.id } as Record<
          string,
          unknown
        >)
      : null;
  },
  list: async (collectionName, orderByField, direction = 'asc') => {
    const collectionRef = collection(firestore, collectionName);
    const q = orderByField ? query(collectionRef, orderBy(orderByField, direction)) : collectionRef;
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }));
  },
  update: async (collectionName, id, updateData) => {
    const docRef = doc(firestore, collectionName, id);
    await updateDoc(docRef, updateData as UpdateData<DocumentData>);
  },
  delete: async (collectionName, id) => {
    const docRef = doc(firestore, collectionName, id);
    await deleteDoc(docRef);
  },
  queryByField: async (collectionName, field, value) => {
    const collectionRef = collection(firestore, collectionName);
    const q = query(collectionRef, where(field, '==', value));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }));
  },
  queryWithFilters: async (collectionName, filters) => {
    const collectionRef = collection(firestore, collectionName);
    const constraints: QueryConstraint[] = filters.map((f) => where(f.field, f.operator, f.value));
    const q = query(collectionRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }));
  },
  queryWithOrder: async (collectionName, orderByField, direction = 'desc', limitCount) => {
    const collectionRef = collection(firestore, collectionName);
    const constraints: QueryConstraint[] = [orderBy(orderByField, direction)];
    if (limitCount) {
      constraints.push(limit(limitCount));
    }
    const q = query(collectionRef, ...constraints);
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }));
  },
  onValueChange: (collectionName, onData, onError) => {
    const collectionRef = collection(firestore, collectionName);
    return onSnapshot(
      collectionRef,
      (snapshot) => {
        onData(snapshot.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id })));
      },
      (error) => onError(error),
    );
  },
  onQueryChange: (collectionName, filters, onData, onError) => {
    const collectionRef = collection(firestore, collectionName);
    const constraints: QueryConstraint[] = filters.map((f) => where(f.field, f.operator, f.value));
    const q = query(collectionRef, ...constraints);
    return onSnapshot(
      q,
      (snapshot) => {
        onData(snapshot.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id })));
      },
      (error) => onError(error),
    );
  },
};

/**
 * Classe base genérica para serviços Firestore
 * Migrado do Realtime Database para Firestore com queries poderosas
 */
export class BaseFirebaseService<T extends { id: string }> implements FirebaseServiceStore<T> {
  protected collectionName: string;
  protected ops: BaseFirebaseOps;

  constructor(collectionName: string, ops: BaseFirebaseOps = defaultBaseFirebaseOps) {
    this.collectionName = collectionName;
    this.ops = ops;
  }

  /**
   * Cria um novo registro
   */
  async create(data: Omit<T, 'id'>): Promise<T & { id: string }> {
    try {
      // Remove undefined values as Firestore doesn't accept them
      const sanitizedData = removeUndefinedValues(data as Record<string, unknown>);
      const dataWithTimestamp = {
        ...sanitizedData,
        created_at: new Date().toISOString(),
      };

      const dataWithId = await this.ops.create(this.collectionName, dataWithTimestamp);
      return dataWithId as unknown as T & { id: string };
    } catch (error) {
      console.error(`❌ Error creating ${this.collectionName}:`, error);
      console.error(`❌ Error details:`, JSON.stringify(error, null, 2));
      throw error;
    }
  }

  /**
   * Obtém um registro por ID
   * @throws Error se houver problema de conexão (não confundir com "não encontrado")
   */
  async get(id: string): Promise<T | null> {
    try {
      const record = await this.ops.get(this.collectionName, id);
      return record ? (record as T) : null;
    } catch (error: unknown) {
      // IMPORTANTE: Propagar erro de conexão para não confundir com "não encontrado"
      console.error(`Error getting ${this.collectionName}/${id}:`, error);

      // Re-throw para que o chamador saiba que houve erro de conexão
      // e não assuma que o documento não existe
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Firestore offline ou erro de conexão: ${message}`);
    }
  }

  /**
   * Lista todos os registros com ordenação opcional
   */
  async list(orderByField?: string, direction: 'asc' | 'desc' = 'asc'): Promise<T[]> {
    try {
      const items = await this.ops.list(this.collectionName, orderByField, direction);
      return items as T[];
    } catch (error) {
      console.error(`Error listing ${this.collectionName}:`, error);
      return [];
    }
  }

  /**
   * Atualiza um registro
   */
  async update(id: string, data: Partial<T>): Promise<T | null> {
    try {
      // Remove undefined values as Firestore doesn't accept them
      const sanitizedData = removeUndefinedValues(data as Record<string, unknown>);
      const updateData = {
        ...sanitizedData,
        updated_at: new Date().toISOString(),
      };

      await this.ops.update(this.collectionName, id, updateData);
      return this.get(id);
    } catch (error) {
      console.error(`Error updating ${this.collectionName}/${id}:`, error);
      throw error;
    }
  }

  /**
   * Deleta um registro
   */
  async delete(id: string): Promise<void> {
    try {
      await this.ops.delete(this.collectionName, id);
    } catch (error) {
      console.error(`Error deleting ${this.collectionName}/${id}:`, error);
      throw error;
    }
  }

  /**
   * Query por campo específico
   */
  async queryByField(field: string, value: unknown): Promise<T[]> {
    try {
      const items = await this.ops.queryByField(this.collectionName, field, value);
      return items as T[];
    } catch (error) {
      console.error(`Error querying ${this.collectionName} by ${field}:`, error);
      return [];
    }
  }

  /**
   * Query avançada com múltiplos filtros
   * NOVO: Impossível no Realtime Database!
   */
  async queryWithFilters(
    filters: { field: string; operator: WhereFilterOp; value: unknown }[],
  ): Promise<T[]> {
    try {
      const items = await this.ops.queryWithFilters(this.collectionName, filters);
      return items as T[];
    } catch (error) {
      console.error(`Error querying ${this.collectionName} with filters:`, error);
      return [];
    }
  }

  /**
   * Query com ordenação e limite
   * NOVO: Queries compostas impossíveis no Realtime Database!
   */
  async queryWithOrder(
    orderByField: string,
    direction: 'asc' | 'desc' = 'desc',
    limitCount?: number,
  ): Promise<T[]> {
    try {
      const items = await this.ops.queryWithOrder(
        this.collectionName,
        orderByField,
        direction,
        limitCount,
      );
      return items as T[];
    } catch (error) {
      console.error(`Error querying ${this.collectionName} with order:`, error);
      return [];
    }
  }

  /**
   * Listener em tempo real (mantém compatibilidade com a API antiga)
   */
  onValueChange(callback: (data: T[]) => void): () => void {
    return this.ops.onValueChange(
      this.collectionName,
      (items) => callback(items as T[]),
      (error) => {
        console.error(`❌ [${this.collectionName}] Erro no onSnapshot:`, error.message);
        if (error.code === 'permission-denied') {
          console.warn(
            `🛑 [${this.collectionName}] Acesso negado. Verifique as regras do Firestore para esta coleção.`,
          );
        }
        callback([]);
      },
    );
  }

  /**
   * Listener em tempo real com query personalizada
   * NOVO: Real-time com filtros complexos!
   */
  onQueryChange(
    filters: { field: string; operator: WhereFilterOp; value: unknown }[],
    callback: (data: T[]) => void,
  ): () => void {
    return this.ops.onQueryChange(
      this.collectionName,
      filters,
      (items) => callback(items as T[]),
      (error) => {
        console.error(`❌ [${this.collectionName}] Erro no onQueryChange:`, error.message);
        if (error.code === 'permission-denied') {
          console.warn(
            `🛑 [${this.collectionName}] Query negada por falta de permissão ou índice ausente.`,
          );
        }
        callback([]);
      },
    );
  }
}
