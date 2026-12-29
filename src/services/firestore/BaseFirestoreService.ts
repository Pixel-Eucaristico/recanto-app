import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Timestamp,
  QueryConstraint,
  DocumentData,
  Unsubscribe,
} from 'firebase/firestore';
import { firestore } from '@/domains/auth/services/firebaseClient';

export interface BaseFirestoreOps {
  getCollectionRef: (collectionName: string) => ReturnType<typeof collection>;
  getDocRef: (collectionName: string, id: string) => ReturnType<typeof doc>;
  addDoc: typeof addDoc;
  setDoc: typeof setDoc;
  getDoc: typeof getDoc;
  getDocs: typeof getDocs;
  updateDoc: typeof updateDoc;
  deleteDoc: typeof deleteDoc;
  query: typeof query;
  where: typeof where;
  orderBy: typeof orderBy;
  limit: typeof limit;
  onSnapshot: typeof onSnapshot;
  nowTimestamp: () => Timestamp;
}

const defaultFirestoreOps: BaseFirestoreOps = {
  getCollectionRef: (collectionName) => collection(firestore, collectionName),
  getDocRef: (collectionName, id) => doc(firestore, collectionName, id),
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
  nowTimestamp: () => Timestamp.now(),
};

/**
 * Classe base genérica para serviços Firestore
 *
 * Vantagens sobre Realtime Database:
 * - Queries complexas (múltiplos filtros + ordenação)
 * - Escalabilidade automática
 * - Offline support nativo
 * - 10GB grátis (vs 1GB)
 */
export class BaseFirestoreService<T extends DocumentData> {
  protected collectionName: string;
  private readonly ops: BaseFirestoreOps;

  constructor(collectionName: string, ops: BaseFirestoreOps = defaultFirestoreOps) {
    this.collectionName = collectionName;
    this.ops = ops;
  }

  /**
   * Cria um novo documento
   */
  async create(data: Omit<T, 'id'>): Promise<T & { id: string }> {
    try {
      const collectionRef = this.ops.getCollectionRef(this.collectionName);

      const dataWithTimestamp = {
        ...data,
        created_at: this.ops.nowTimestamp(),
      } as DocumentData;

      const docRef = await this.ops.addDoc(collectionRef, dataWithTimestamp);

      // Atualizar com o ID
      await this.ops.updateDoc(docRef, { id: docRef.id });

      return {
        ...data,
        id: docRef.id,
        created_at: new Date().toISOString(),
      } as unknown as T & { id: string };
    } catch (error) {
      console.error(`Error creating ${this.collectionName}:`, error);
      throw error;
    }
  }

  /**
   * Cria documento com ID customizado
   */
  async createWithId(id: string, data: Omit<T, 'id'>): Promise<T & { id: string }> {
    try {
      const docRef = this.ops.getDocRef(this.collectionName, id);

      const dataWithTimestamp = {
        ...data,
        id,
        created_at: this.ops.nowTimestamp(),
      } as DocumentData;

      await this.ops.setDoc(docRef, dataWithTimestamp);

      return {
        ...data,
        id,
        created_at: new Date().toISOString(),
      } as unknown as T & { id: string };
    } catch (error) {
      console.error(`Error creating ${this.collectionName} with ID:`, error);
      throw error;
    }
  }

  /**
   * Obtém um documento por ID
   */
  async get(id: string): Promise<T | null> {
    try {
      const docRef = this.ops.getDocRef(this.collectionName, id);
      const docSnap = await this.ops.getDoc(docRef);

      if (docSnap.exists()) {
        return this.convertTimestamp(docSnap.data()) as T;
      }
      return null;
    } catch (error) {
      console.error(`Error getting ${this.collectionName}/${id}:`, error);
      return null;
    }
  }

  /**
   * Lista todos os documentos
   */
  async list(orderByField?: string, orderDirection: 'asc' | 'desc' = 'asc'): Promise<T[]> {
    try {
      const collectionRef = this.ops.getCollectionRef(this.collectionName);

      let q = this.ops.query(collectionRef);

      if (orderByField) {
        q = this.ops.query(collectionRef, this.ops.orderBy(orderByField, orderDirection));
      }

      const querySnapshot = await this.ops.getDocs(q);

      return querySnapshot.docs.map((doc) => this.convertTimestamp(doc.data()) as T);
    } catch (error) {
      console.error(`Error listing ${this.collectionName}:`, error);
      return [];
    }
  }

  /**
   * Atualiza um documento
   */
  async update(id: string, data: Partial<T>): Promise<T | null> {
    try {
      const docRef = this.ops.getDocRef(this.collectionName, id);

      const updateData = {
        ...data,
        updated_at: this.ops.nowTimestamp(),
      } as DocumentData;

      await this.ops.updateDoc(docRef, updateData);

      return this.get(id);
    } catch (error) {
      console.error(`Error updating ${this.collectionName}/${id}:`, error);
      throw error;
    }
  }

  /**
   * Deleta um documento
   */
  async delete(id: string): Promise<void> {
    try {
      const docRef = this.ops.getDocRef(this.collectionName, id);
      await this.ops.deleteDoc(docRef);
    } catch (error) {
      console.error(`Error deleting ${this.collectionName}/${id}:`, error);
      throw error;
    }
  }

  /**
   * Query por campo específico
   */
  async queryByField(
    field: string,
    operator: '==' | '!=' | '<' | '<=' | '>' | '>=',
    value: unknown,
  ): Promise<T[]> {
    try {
      const collectionRef = this.ops.getCollectionRef(this.collectionName);
      const q = this.ops.query(collectionRef, this.ops.where(field, operator, value));

      const querySnapshot = await this.ops.getDocs(q);

      return querySnapshot.docs.map((doc) => this.convertTimestamp(doc.data()) as T);
    } catch (error) {
      console.error(`Error querying ${this.collectionName} by ${field}:`, error);
      return [];
    }
  }

  /**
   * Query complexa (múltiplos filtros + ordenação)
   * IMPOSSÍVEL no Realtime Database! 🚀
   */
  async complexQuery(
    filters: Array<{
      field: string;
      operator: '==' | '!=' | '<' | '<=' | '>' | '>=';
      value: unknown;
    }>,
    orderByField?: string,
    orderDirection: 'asc' | 'desc' = 'asc',
    limitCount?: number,
  ): Promise<T[]> {
    try {
      const collectionRef = this.ops.getCollectionRef(this.collectionName);
      const constraints: QueryConstraint[] = [];

      // Adicionar filtros
      filters.forEach((filter) => {
        constraints.push(this.ops.where(filter.field, filter.operator, filter.value));
      });

      // Adicionar ordenação
      if (orderByField) {
        constraints.push(this.ops.orderBy(orderByField, orderDirection));
      }

      // Adicionar limit
      if (limitCount) {
        constraints.push(this.ops.limit(limitCount));
      }

      const q = this.ops.query(collectionRef, ...constraints);
      const querySnapshot = await this.ops.getDocs(q);

      return querySnapshot.docs.map((doc) => this.convertTimestamp(doc.data()) as T);
    } catch (error) {
      console.error(`Error complex query ${this.collectionName}:`, error);
      return [];
    }
  }

  /**
   * Listener em tempo real (real-time updates)
   */
  onSnapshot(callback: (data: T[]) => void): Unsubscribe {
    const collectionRef = this.ops.getCollectionRef(this.collectionName);

    return this.ops.onSnapshot(collectionRef, (snapshot) => {
      const data = snapshot.docs.map((doc) => this.convertTimestamp(doc.data()) as T);
      callback(data);
    });
  }

  /**
   * Listener para documento específico
   */
  onDocSnapshot(id: string, callback: (data: T | null) => void): Unsubscribe {
    const docRef = this.ops.getDocRef(this.collectionName, id);

    return this.ops.onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        callback(this.convertTimestamp(snapshot.data()) as T);
      } else {
        callback(null);
      }
    });
  }

  /**
   * Converte Timestamp do Firestore para ISO string
   */
  private convertTimestamp(data: DocumentData): DocumentData {
    const converted = { ...data };

    Object.keys(converted).forEach((key) => {
      if (converted[key] instanceof Timestamp) {
        converted[key] = converted[key].toDate().toISOString();
      }
    });

    return converted;
  }
}
