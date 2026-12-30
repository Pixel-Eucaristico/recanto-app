/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server';
import {
  BaseFirebaseService,
  removeUndefinedValues,
  type BaseFirebaseOps,
} from '@/services/firebase/BaseFirebaseService';
import {
  buildLibraryDownloadDeps,
  handleLibraryEpubGet,
  handleLibraryPdfGet,
} from '@/app/api/library/libraryDownload.core';
import type { Book, BookChapter } from '@/domain/library/types';

interface Item {
  id: string;
  title: string;
  order: number;
  optional?: string;
}

describe('Wave 11 — BaseFirebaseService & libraryDownload.core deep coverage', () => {
  it('removeUndefinedValues recursively omits undefined fields and preserves null and arrays', () => {
    const input = {
      keep: 'value',
      omit: undefined,
      nested: { keep: 1, omit: undefined },
      list: [{ omit: undefined, keep: true }],
      nullable: null,
    };

    expect(removeUndefinedValues(input)).toEqual({
      keep: 'value',
      nested: { keep: 1 },
      list: [{ omit: undefined, keep: true }],
      nullable: null,
    });
  });

  it('BaseFirebaseService executa CRUD, queries, listeners e tratamento de erros via ops DI', async () => {
    const store = new Map<string, Record<string, unknown>>();
    const snapListeners: Array<(items: Array<Record<string, unknown>>) => void> = [];
    const errListeners: Array<(err: { message?: string; code?: string }) => void> = [];
    let shouldFail = false;

    const ops: BaseFirebaseOps = {
      create: async (_col, data) => {
        if (shouldFail) throw new Error('create-fail');
        const row = { ...data, id: 'gen-1' };
        store.set('gen-1', row);
        return row;
      },
      get: async (_col, id) => {
        if (shouldFail) throw new Error('offline');
        return store.get(id) ?? null;
      },
      list: async () => {
        if (shouldFail) throw new Error('list-fail');
        return Array.from(store.values());
      },
      update: async (_col, id, data) => {
        if (shouldFail) throw new Error('update-fail');
        const prev = store.get(id) ?? { id };
        store.set(id, { ...prev, ...data });
      },
      delete: async (_col, id) => {
        if (shouldFail) throw new Error('delete-fail');
        store.delete(id);
      },
      queryByField: async (_col, field, value) => {
        if (shouldFail) throw new Error('qbf-fail');
        return Array.from(store.values()).filter((r) => r[field] === value);
      },
      queryWithFilters: async (_col, filters) => {
        if (shouldFail) throw new Error('qwf-fail');
        return Array.from(store.values()).filter((r) =>
          filters.every((f) => r[f.field] === f.value),
        );
      },
      queryWithOrder: async () => {
        if (shouldFail) throw new Error('qwo-fail');
        return Array.from(store.values());
      },
      onValueChange: (_col, onData, onError) => {
        snapListeners.push(onData);
        errListeners.push(onError);
        return () => {};
      },
      onQueryChange: (_col, _filters, onData, onError) => {
        snapListeners.push(onData);
        errListeners.push(onError);
        return () => {};
      },
    };

    const svc = new BaseFirebaseService<Item>('items', ops);
    const created = await svc.create({ title: 'Item 1', order: 1, optional: undefined });
    expect(created.id).toBe('gen-1');
    expect((await svc.get('gen-1'))?.title).toBe('Item 1');
    expect(await svc.get('missing')).toBeNull();
    expect(await svc.list('order', 'asc')).toHaveLength(1);

    const updated = await svc.update('gen-1', { title: 'Item 1 Editado', optional: undefined });
    expect(updated?.title).toBe('Item 1 Editado');

    expect(await svc.queryByField('title', 'Item 1 Editado')).toHaveLength(1);
    expect(await svc.queryWithFilters([{ field: 'order', operator: '==', value: 1 }])).toHaveLength(
      1,
    );
    expect(await svc.queryWithOrder('order', 'desc', 5)).toHaveLength(1);

    const received: Item[][] = [];
    const unsub1 = svc.onValueChange((d) => received.push(d));
    const unsub2 = svc.onQueryChange([{ field: 'order', operator: '==', value: 1 }], (d) =>
      received.push(d),
    );
    snapListeners[0]([{ id: '1', title: 'A', order: 1 }]);
    snapListeners[1]([{ id: '2', title: 'B', order: 2 }]);
    errListeners[0]({ code: 'permission-denied', message: 'denied' });
    errListeners[1]({ code: 'unavailable', message: 'down' });
    unsub1();
    unsub2();
    expect(received).toHaveLength(4);

    await svc.delete('gen-1');
    expect(await svc.get('gen-1')).toBeNull();

    // Error paths
    const errSpy = console.error;
    const warnSpy = console.warn;
    console.error = () => {};
    console.warn = () => {};
    shouldFail = true;
    await expect(svc.create({ title: 'x', order: 1 })).rejects.toThrow('create-fail');
    await expect(svc.get('1')).rejects.toThrow(/Firestore offline/);
    expect(await svc.list()).toEqual([]);
    await expect(svc.update('1', { title: 'y' })).rejects.toThrow('update-fail');
    await expect(svc.delete('1')).rejects.toThrow('delete-fail');
    expect(await svc.queryByField('a', 1)).toEqual([]);
    expect(await svc.queryWithFilters([])).toEqual([]);
    expect(await svc.queryWithOrder('order')).toEqual([]);
    console.error = errSpy;
    console.warn = warnSpy;
  });

  it('buildLibraryDownloadDeps e handleLibraryPdfGet/EpubGet cobrem Bearer fallback, cover assets e falhas parciais de capítulo', async () => {
    const book: Book = {
      id: 'bk-dl',
      title: 'Livro Teste',
      author: 'Autor',
      language: 'pt',
      cover_url: 'https://cdn.example.com/cover.png',
      back_cover_url: 'https://cdn.example.com/back.png',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u1',
      created_at: '',
    };
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'bk-dl',
        order: 1,
        title: 'Cap 1',
        kind: 'chapter',
        blocks: [{ id: 'b1', kind: 'paragraph', ref: '1:1', content: 'Texto' }],
        created_at: '',
      },
      {
        id: 'ch-2',
        book_id: 'bk-dl',
        order: 2,
        title: 'Cap 2 Falho',
        kind: 'chapter',
        blocks: [],
        created_at: '',
      },
    ];

    const depsWithToken = buildLibraryDownloadDeps({
      verifyIdToken: async (t) => {
        if (t === 'bad-tok') throw new Error('invalid');
        return { uid: 'u-tok' };
      },
      verifySession: async () => ({
        uid: 'u-sess',
        role: 'missionario',
        features: ['download:library'],
      }),
      getUserDoc: async () => ({
        exists: true,
        data: () => ({
          role: 'missionario',
          features: ['download:library'],
          birthdate: '1990-01-01',
        }),
      }),
      hasReadingProgress: async () => true,
      hasContentGrant: async () => false,
      getBook: async () => book,
      listChapters: async () => chapters,
    });

    const reqBearerOk = new NextRequest('https://recanto.org/api/library/bk-dl/epub', {
      headers: { Authorization: 'Bearer good-tok' },
    });
    expect((await depsWithToken.verifyRequest(reqBearerOk))?.uid).toBe('u-tok');

    const reqBearerFallback = new NextRequest('https://recanto.org/api/library/bk-dl/epub', {
      headers: { Authorization: 'Bearer bad-tok' },
    });
    expect((await depsWithToken.verifyRequest(reqBearerFallback))?.uid).toBe('u-sess');

    const depsNoSess = buildLibraryDownloadDeps({
      verifyIdToken: async () => {
        throw new Error('bad');
      },
      verifySession: async () => null,
      getUserDoc: async () => ({ exists: false }),
      hasReadingProgress: async () => false,
      hasContentGrant: async () => false,
      getBook: async () => null,
      listChapters: async () => [],
    });
    expect(
      await depsNoSess.verifyRequest(new NextRequest('https://recanto.org/api/library/bk-dl/epub')),
    ).toBeNull();
    const unauthorizedEpub = await handleLibraryEpubGet(
      new NextRequest('https://recanto.org/api/library/bk-dl/epub'),
      'bk-dl',
      { ...depsNoSess, generateEpub: async () => Buffer.from('unused') },
    );
    expect(unauthorizedEpub.status).toBe(401);

    const forbiddenEpub = await handleLibraryEpubGet(
      new NextRequest('https://recanto.org/api/library/bk-dl/epub'),
      'bk-dl',
      {
        ...depsNoSess,
        verifyRequest: async () => ({ uid: 'u-denied', role: 'visitante', features: [] }),
        generateEpub: async () => Buffer.from('unused'),
      },
    );
    expect(forbiddenEpub.status).toBe(403);
    expect(await depsWithToken.userHasProgress('u-tok', 'bk-dl')).toBe(true);
    expect(await depsWithToken.userHasGrant('u-tok', 'bk-dl')).toBe(false);

    // Handle epub with cover_url hitting defaultFetchAssetBuffer fallback safely
    const epubRes = await handleLibraryEpubGet(reqBearerOk, 'bk-dl', {
      ...depsWithToken,
      fetchAssetBuffer: async () => Buffer.from('img'),
      generateEpub: async (_b, _ch, cov) => Buffer.from(cov ? 'epub-ok' : 'no-cov'),
    });
    expect(epubRes.status).toBe(200);

    // Handle pdf where second chapter fails compilation
    const warnSpy = console.warn;
    console.warn = () => {};
    const pdfRes = await handleLibraryPdfGet(reqBearerOk, 'bk-dl', {
      ...depsWithToken,
      fetchAssetBuffer: async () => undefined,
      loadPdfCompiler: async () => ({
        generate: async () => Buffer.from('pdf-ok'),
        generateWithMetadata: async (_b, chs) => {
          if (chs[0].id === 'ch-2') throw new Error('typst fail');
          return {
            buffer: Buffer.from('pdf-chunk'),
            tocEntries: [{ title: chs[0].title, level: 1, page: 1 }],
            pageCount: 1,
          } as never;
        },
      }),
      pdfLib: {
        create: async () => ({
          setTitle: () => {},
          setAuthor: () => {},
          setLanguage: () => {},
          loadChunk: async () => ({ pageCount: 1, indices: [0] }),
          copyFromChunk: async () => {},
          getPageCount: () => 1,
          save: async () => new Uint8Array([1, 2, 3]),
        }),
      },
    });
    console.warn = warnSpy;
    expect(pdfRes.status).toBe(200);
  });
});
