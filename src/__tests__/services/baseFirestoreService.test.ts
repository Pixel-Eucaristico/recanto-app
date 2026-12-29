import { Timestamp, type DocumentData } from 'firebase/firestore';
import {
  BaseFirestoreService,
  type BaseFirestoreOps,
} from '@/services/firestore/BaseFirestoreService';

interface SampleItem extends DocumentData {
  id: string;
  title: string;
  count: number;
  created_at?: unknown;
  updated_at?: unknown;
}

function createInMemoryFirestoreOps(initial: Record<string, DocumentData> = {}) {
  const store = new Map<string, DocumentData>(Object.entries(initial));
  const listeners = new Set<(items: DocumentData[]) => void>();
  const docListeners = new Map<string, Set<(item: DocumentData | null) => void>>();
  let seq = 1;
  let forceError: Error | null = null;

  const ops: BaseFirestoreOps = {
    getCollectionRef: (col) =>
      ({ col }) as unknown as ReturnType<BaseFirestoreOps['getCollectionRef']>,
    getDocRef: (col, id) =>
      ({ col, id, path: `${col}/${id}` }) as unknown as ReturnType<BaseFirestoreOps['getDocRef']>,
    addDoc: (async (_ref, data) => {
      if (forceError) throw forceError;
      const id = `auto-${seq++}`;
      store.set(id, { ...(data as DocumentData), id });
      return { id } as never;
    }) as BaseFirestoreOps['addDoc'],
    setDoc: (async (docRef, data) => {
      if (forceError) throw forceError;
      const id = (docRef as unknown as { id: string }).id;
      store.set(id, { ...(data as DocumentData) });
    }) as BaseFirestoreOps['setDoc'],
    getDoc: (async (docRef) => {
      if (forceError) throw forceError;
      const id = (docRef as unknown as { id: string }).id;
      const found = store.get(id);
      return {
        exists: () => Boolean(found),
        data: () => found,
      } as never;
    }) as BaseFirestoreOps['getDoc'],
    getDocs: (async (q) => {
      if (forceError) throw forceError;
      const parsed = q as unknown as {
        where?: Array<{ field: string; op: string; value: unknown }>;
        orderBy?: { field: string; dir: 'asc' | 'desc' };
        limitCount?: number;
      };
      let docs = Array.from(store.values());
      for (const w of parsed.where ?? []) {
        docs = docs.filter((item) => {
          const val = item[w.field];
          if (w.op === '==') return val === w.value;
          if (w.op === '!=') return val !== w.value;
          if (w.op === '>') return Number(val) > Number(w.value);
          if (w.op === '>=') return Number(val) >= Number(w.value);
          if (w.op === '<') return Number(val) < Number(w.value);
          if (w.op === '<=') return Number(val) <= Number(w.value);
          return true;
        });
      }
      if (parsed.orderBy) {
        const { field, dir } = parsed.orderBy;
        docs = [...docs].sort((a, b) => {
          const av = String(a[field] ?? '');
          const bv = String(b[field] ?? '');
          return dir === 'desc' ? bv.localeCompare(av) : av.localeCompare(bv);
        });
      }
      if (parsed.limitCount) docs = docs.slice(0, parsed.limitCount);
      return {
        docs: docs.map((d) => ({ data: () => d })),
      } as never;
    }) as BaseFirestoreOps['getDocs'],
    updateDoc: (async (docRef, data) => {
      if (forceError) throw forceError;
      const id = (docRef as unknown as { id: string }).id;
      const existing = store.get(id) ?? {};
      store.set(id, { ...existing, ...(data as DocumentData) });
    }) as BaseFirestoreOps['updateDoc'],
    deleteDoc: (async (docRef) => {
      if (forceError) throw forceError;
      const id = (docRef as unknown as { id: string }).id;
      store.delete(id);
    }) as BaseFirestoreOps['deleteDoc'],
    query: ((_col, ...constraints) => {
      const state: {
        where: Array<{ field: string; op: string; value: unknown }>;
        orderBy?: { field: string; dir: 'asc' | 'desc' };
        limitCount?: number;
      } = { where: [] };
      for (const c of constraints as unknown as Array<{
        kind: string;
        field?: string;
        op?: string;
        value?: unknown;
        dir?: 'asc' | 'desc';
        count?: number;
      }>) {
        if (c?.kind === 'where') {
          state.where.push({ field: c.field!, op: c.op!, value: c.value });
        } else if (c?.kind === 'orderBy') {
          state.orderBy = { field: c.field!, dir: c.dir ?? 'asc' };
        } else if (c?.kind === 'limit') {
          state.limitCount = c.count;
        }
      }
      return state as never;
    }) as BaseFirestoreOps['query'],
    where: ((field, op, value) =>
      ({ kind: 'where', field, op, value }) as never) as BaseFirestoreOps['where'],
    orderBy: ((field, dir = 'asc') =>
      ({ kind: 'orderBy', field, dir }) as never) as BaseFirestoreOps['orderBy'],
    limit: ((count) => ({ kind: 'limit', count }) as never) as BaseFirestoreOps['limit'],
    onSnapshot: ((ref, cb) => {
      const target = ref as unknown as { id?: string };
      if (target.id) {
        const set = docListeners.get(target.id) ?? new Set();
        set.add(cb as unknown as (item: DocumentData | null) => void);
        docListeners.set(target.id, set);
        const found = store.get(target.id);
        (cb as (snap: { exists: () => boolean; data: () => DocumentData | undefined }) => void)({
          exists: () => Boolean(found),
          data: () => found,
        });
        return () => set.delete(cb as unknown as (item: DocumentData | null) => void);
      }
      listeners.add(cb as unknown as (items: DocumentData[]) => void);
      (cb as (snap: { docs: Array<{ data: () => DocumentData }> }) => void)({
        docs: Array.from(store.values()).map((d) => ({ data: () => d })),
      });
      return () => listeners.delete(cb as unknown as (items: DocumentData[]) => void);
    }) as BaseFirestoreOps['onSnapshot'],
    nowTimestamp: () => Timestamp.fromDate(new Date('2026-01-15T12:00:00.000Z')),
  };

  return {
    ops,
    store,
    setForceError: (err: Error | null) => {
      forceError = err;
    },
  };
}

describe('BaseFirestoreService', () => {
  it('executa CRUD, queries simples/complexas, conversão de Timestamp e snapshots via DI', async () => {
    const env = createInMemoryFirestoreOps();
    const svc = new BaseFirestoreService<SampleItem>('sample_items', env.ops);

    const created = await svc.create({ title: 'Item A', count: 10 });
    expect(created.id).toBe('auto-1');

    const withId = await svc.createWithId('custom-1', { title: 'Item B', count: 20 });
    expect(withId.id).toBe('custom-1');

    const fetched = await svc.get('custom-1');
    expect(fetched?.title).toBe('Item B');
    expect(fetched?.created_at).toBe('2026-01-15T12:00:00.000Z');
    expect(await svc.get('inexistente')).toBeNull();

    const ordered = await svc.list('title', 'desc');
    expect(ordered.map((x) => x.title)).toEqual(['Item B', 'Item A']);
    expect((await svc.list()).length).toBe(2);

    const updated = await svc.update('custom-1', { count: 25 });
    expect(updated?.count).toBe(25);
    expect(updated?.updated_at).toBe('2026-01-15T12:00:00.000Z');

    const byField = await svc.queryByField('title', '==', 'Item A');
    expect(byField).toHaveLength(1);

    const complex = await svc.complexQuery(
      [{ field: 'count', operator: '>=', value: 10 }],
      'title',
      'asc',
      1,
    );
    expect(complex).toHaveLength(1);
    expect(complex[0].title).toBe('Item A');

    const snapList: SampleItem[][] = [];
    const unsubCol = svc.onSnapshot((items) => snapList.push(items));
    expect(snapList[0]).toHaveLength(2);
    unsubCol();

    const docSnapshots: Array<SampleItem | null> = [];
    const unsubDoc1 = svc.onDocSnapshot('custom-1', (item) => docSnapshots.push(item));
    const unsubDoc2 = svc.onDocSnapshot('nao-existe', (item) => docSnapshots.push(item));
    expect(docSnapshots[0]?.id).toBe('custom-1');
    expect(docSnapshots[1]).toBeNull();
    unsubDoc1();
    unsubDoc2();

    await svc.delete('custom-1');
    expect(await svc.get('custom-1')).toBeNull();
  });

  it('trata falhas propagando erros em escritas e retornando fallback em leituras', async () => {
    const env = createInMemoryFirestoreOps();
    const svc = new BaseFirestoreService<SampleItem>('sample_items', env.ops);
    const origError = console.error;
    console.error = () => {};

    try {
      env.setForceError(new Error('firestore down'));
      await expect(svc.create({ title: 'X', count: 1 })).rejects.toThrow('firestore down');
      await expect(svc.createWithId('id-1', { title: 'X', count: 1 })).rejects.toThrow(
        'firestore down',
      );
      await expect(svc.update('id-1', { count: 2 })).rejects.toThrow('firestore down');
      await expect(svc.delete('id-1')).rejects.toThrow('firestore down');

      expect(await svc.get('id-1')).toBeNull();
      expect(await svc.list()).toEqual([]);
      expect(await svc.queryByField('title', '==', 'X')).toEqual([]);
      expect(await svc.complexQuery([{ field: 'count', operator: '>', value: 0 }])).toEqual([]);
    } finally {
      console.error = origError;
    }
  });
});
