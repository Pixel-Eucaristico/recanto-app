import { BaseFirebaseService, type BaseFirebaseOps } from '@/services/firebase/BaseFirebaseService';
import { EventService } from '@/services/firebase/EventService';
import { UserService } from '@/services/firebase/UserService';
import { ForumTopicService, ForumPostService } from '@/services/firebase/ForumService';
import { DesafioService, DesafioRegistroService } from '@/services/firebase/DesafioService';
import { DonationService } from '@/services/firebase/DonationService';
import { MaterialService } from '@/services/firebase/MaterialService';
import { ContentPageService } from '@/services/firebase/ContentPageService';
import { ModConfigService } from '@/services/firebase/ModConfigService';
import { AcompanhamentoService } from '@/services/firebase/AcompanhamentoService';
import { MenuConfigService } from '@/services/firebase/MenuConfigService';
import { createUserProfile } from '@/services/firebase/createUserProfile';
import {
  AuthService,
  type AuthServiceOps,
  type AuthUserMinimal,
} from '@/services/firebase/AuthService';
import { AppConfigService } from '@/services/firebase/AppConfigService';
import type { Event, FirebaseUser } from '@/types/firebase-entities';
import type { CMSPage, MenuConfig } from '@/types/cms-types';

function createMemoryFirebaseOps(options: { failAll?: boolean } = {}) {
  const db = new Map<string, Map<string, Record<string, unknown>>>();
  let seq = 0;
  const valueListeners: Array<{
    col: string;
    onData: (items: Array<Record<string, unknown>>) => void;
    onError: (err: { message?: string; code?: string }) => void;
  }> = [];
  const queryListeners: Array<{
    col: string;
    onData: (items: Array<Record<string, unknown>>) => void;
    onError: (err: { message?: string; code?: string }) => void;
  }> = [];

  const getCol = (name: string) => {
    let col = db.get(name);
    if (!col) {
      col = new Map();
      db.set(name, col);
    }
    return col;
  };

  const assertOk = () => {
    if (options.failAll) throw new Error('Simulated Firestore offline');
  };

  const matches = (
    item: Record<string, unknown>,
    f: { field: string; operator: string; value: unknown },
  ) => {
    const v = item[f.field];
    if (f.operator === '==') return v === f.value;
    if (f.operator === '>=') return String(v ?? '') >= String(f.value ?? '');
    if (f.operator === '<=') return String(v ?? '') <= String(f.value ?? '');
    if (f.operator === 'array-contains') return Array.isArray(v) && v.includes(f.value);
    return true;
  };

  const ops: BaseFirebaseOps = {
    create: async (colName, data) => {
      assertOk();
      const id = `doc-${++seq}`;
      const saved = { ...data, id };
      getCol(colName).set(id, saved);
      return saved;
    },
    get: async (colName, id) => {
      assertOk();
      const found = getCol(colName).get(id);
      return found ? { ...found, id } : null;
    },
    list: async (colName, orderByField, direction = 'asc') => {
      assertOk();
      const items = Array.from(getCol(colName).values()).map((d) => ({ ...d }));
      if (orderByField) {
        items.sort((a, b) => {
          const av = String(a[orderByField] ?? '');
          const bv = String(b[orderByField] ?? '');
          return direction === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
        });
      }
      return items;
    },
    update: async (colName, id, data) => {
      assertOk();
      const cur = getCol(colName).get(id) ?? { id };
      getCol(colName).set(id, { ...cur, ...data, id });
    },
    delete: async (colName, id) => {
      assertOk();
      getCol(colName).delete(id);
    },
    queryByField: async (colName, field, value) => {
      assertOk();
      return Array.from(getCol(colName).values()).filter((d) => d[field] === value);
    },
    queryWithFilters: async (colName, filters) => {
      assertOk();
      return Array.from(getCol(colName).values()).filter((d) =>
        filters.every((f) => matches(d, f)),
      );
    },
    queryWithOrder: async (colName, orderByField, direction = 'desc', limitCount) => {
      assertOk();
      const items = Array.from(getCol(colName).values()).sort((a, b) => {
        const av = String(a[orderByField] ?? '');
        const bv = String(b[orderByField] ?? '');
        return direction === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
      });
      return limitCount ? items.slice(0, limitCount) : items;
    },
    onValueChange: (colName, onData, onError) => {
      valueListeners.push({ col: colName, onData, onError });
      onData(Array.from(getCol(colName).values()));
      return () => {};
    },
    onQueryChange: (colName, filters, onData, onError) => {
      queryListeners.push({ col: colName, onData, onError });
      onData(
        Array.from(getCol(colName).values()).filter((d) => filters.every((f) => matches(d, f))),
      );
      return () => {};
    },
  };

  return { ops, db, valueListeners, queryListeners };
}

describe('Wave 8 — Services Layer DI Coverage', () => {
  it('BaseFirebaseService cobre CRUD, queries, listeners e erros sem mocks', async () => {
    const { ops, valueListeners, queryListeners } = createMemoryFirebaseOps();
    const svc = new BaseFirebaseService<{
      id: string;
      title: string;
      tag?: string;
      count?: number;
    }>('items', ops);

    const created = await svc.create({ title: 'Alpha', tag: undefined, count: 2 });
    expect(created.id).toBe('doc-1');
    expect(await svc.get(created.id)).toMatchObject({ title: 'Alpha' });
    expect(await svc.get('missing')).toBeNull();

    await svc.create({ title: 'Beta', tag: 'one', count: 5 });
    expect(await svc.list()).toHaveLength(2);
    expect((await svc.list('title', 'desc'))[0].title).toBe('Beta');

    const updated = await svc.update(created.id, { title: 'Alpha 2', tag: undefined });
    expect(updated?.title).toBe('Alpha 2');
    expect(await svc.queryByField('tag', 'one')).toHaveLength(1);
    expect(
      await svc.queryWithFilters([{ field: 'title', operator: '==', value: 'Beta' }]),
    ).toHaveLength(1);
    expect(await svc.queryWithOrder('title', 'desc', 1)).toHaveLength(1);

    const valEvents: unknown[] = [];
    const unsub1 = svc.onValueChange((items) => valEvents.push(items.length));
    valueListeners[0].onError({ code: 'permission-denied', message: 'Denied' });
    unsub1();

    const qEvents: unknown[] = [];
    const unsub2 = svc.onQueryChange([{ field: 'tag', operator: '==', value: 'one' }], (items) =>
      qEvents.push(items.length),
    );
    queryListeners[0].onError({ code: 'permission-denied', message: 'Denied' });
    unsub2();
    expect(valEvents).toEqual([2, 0]);
    expect(qEvents).toEqual([1, 0]);

    await svc.delete(created.id);
    expect(await svc.get(created.id)).toBeNull();

    const failing = new BaseFirebaseService<{ id: string; title: string }>(
      'items',
      createMemoryFirebaseOps({ failAll: true }).ops,
    );
    await expect(failing.create({ title: 'x' })).rejects.toThrow('Simulated Firestore offline');
    await expect(failing.get('id')).rejects.toThrow('Firestore offline');
    expect(await failing.list()).toEqual([]);
    await expect(failing.update('id', { title: 'y' })).rejects.toThrow();
    await expect(failing.delete('id')).rejects.toThrow();
    expect(await failing.queryByField('a', 'b')).toEqual([]);
    expect(await failing.queryWithFilters([])).toEqual([]);
    expect(await failing.queryWithOrder('a')).toEqual([]);
  });

  it('subclasses de BaseFirebaseService operam via ops in-memory', async () => {
    const { ops } = createMemoryFirebaseOps();

    const syncCalls: string[] = [];
    const evSvc = new EventService({
      ops,
      queryUpcoming: async () => [],
      queryPublic: async () => [],
      isServerSide: () => true,
      getCalendarService: async () => ({
        getConfig: async () => ({
          userId: 'u1',
          syncEnabled: true,
          calendarId: 'primary',
          tokens: {
            access_token: 'acc',
            refresh_token: 'ref',
            scope: 'calendar',
            token_type: 'Bearer',
            expiry_date: 9999999999999,
          },
          updated_at: '',
        }),
        createEventInGoogle: async () => {
          syncCalls.push('create');
          return 'gcal-1';
        },
        updateEventInGoogle: async () => {
          syncCalls.push('update');
        },
        deleteEventFromGoogle: async () => {
          syncCalls.push('delete');
        },
      }),
    });
    const ev = await evSvc.create({
      title: 'Terço',
      description: 'Oração',
      type: 'oracao',
      start: '2026-05-01T18:00:00.000Z',
      end: '2026-05-01T19:00:00.000Z',
      target_audience: ['recantiano'],
      is_public: true,
      created_by: 'u1',
      created_at: '',
    });
    expect(await evSvc.getEventsByType('oracao')).toHaveLength(1);
    expect(await evSvc.getEventsByRole('recantiano')).toHaveLength(1);
    expect(await evSvc.getEventsByPeriod('2026-05-01', '2026-05-02')).toHaveLength(1);
    expect(await evSvc.getUpcomingEvents(5, true)).toEqual([]);
    expect(await evSvc.getPublicEvents(5)).toEqual([]);
    await evSvc.setPublic(ev.id, false);
    const createdSync = await evSvc.createAndSync({ ...ev, is_public: false } as Event, 'u1');
    await evSvc.updateAndSync(createdSync.id, { title: 'Terço Vivo' }, 'u1');
    await evSvc.deleteAndSync(createdSync.id, 'u1');
    expect(syncCalls).toContain('create');

    const userSvc = new UserService(ops);
    const u1 = await userSvc.create({
      name: 'Maria',
      email: 'maria@recanto.org',
      role: 'missionario',
      created_at: '',
    });
    const u2 = await userSvc.create({
      name: 'João',
      email: 'joao@recanto.org',
      role: 'recantiano',
      created_at: '',
    });
    await userSvc.vincularRecantianoAMissionario(u2.id, u1.id);
    await userSvc.vincularPaiAFilho(u1.id, u2.id);
    await userSvc.updateRole(u2.id, 'recantiano');
    expect((await userSvc.getUserByEmail('maria@recanto.org'))?.id).toBe(u1.id);
    expect(await userSvc.getUsersByRole('missionario')).toHaveLength(1);
    expect(await userSvc.getRecantianosByMissionario(u1.id)).toHaveLength(1);
    expect((await userSvc.getFilhoRecantiano(u1.id))?.id).toBe(u2.id);

    const topicSvc = new ForumTopicService(ops);
    const postSvc = new ForumPostService(ops);
    const tp = await topicSvc.create({
      title: 'Espiritualidade',
      description: '',
      category: 'oracao',
      created_by: u1.id,
      created_by_name: 'Maria',
      is_pinned: true,
      is_locked: false,
      created_at: '',
    });
    await topicSvc.togglePin(tp.id, false);
    await topicSvc.toggleLock(tp.id, true);
    expect(await topicSvc.getPinnedTopics()).toHaveLength(0);
    expect(await topicSvc.getTopicsByCategory('oracao')).toHaveLength(1);
    expect(await topicSvc.getTopicsByUser(u1.id)).toHaveLength(1);
    const fp = await postSvc.create({
      topic_id: tp.id,
      created_by: u1.id,
      created_by_name: 'Maria',
      content: 'Paz',
      is_approved: false,
      created_at: '',
    } as never);
    expect(await postSvc.getPostsByTopic(tp.id)).toHaveLength(1);
    expect(await postSvc.getPostsByUser(u1.id)).toHaveLength(1);
    expect(await postSvc.getPendingPosts()).toHaveLength(1);
    await postSvc.approvePost(fp.id);
    await postSvc.rejectPost(fp.id);

    const desSvc = new DesafioService(ops);
    const regSvc = new DesafioRegistroService(ops);
    const d1 = await desSvc.create({
      title: 'Jejum',
      description: '',
      category: 'oracao',
      difficulty: 'facil',
      points: 20,
      created_at: '',
    });
    expect(await desSvc.getByCategory('oracao')).toHaveLength(1);
    expect(await desSvc.getByDifficulty('facil')).toHaveLength(1);
    const r1 = await regSvc.create({
      desafio_id: d1.id,
      recantiano_id: u2.id,
      completed: false,
      created_at: '',
    });
    expect(await regSvc.getByRecantiano(u2.id)).toHaveLength(1);
    expect(await regSvc.getByDesafio(d1.id)).toHaveLength(1);
    await regSvc.completeDesafio(r1.id, 'Boa prática');
    expect(await regSvc.getCompletedByRecantiano(u2.id)).toHaveLength(1);
    expect(await regSvc.hasCompleted(u2.id, d1.id)).toBe(true);
    expect(await regSvc.getTotalPoints(u2.id, desSvc)).toBe(20);

    const donSvc = new DonationService(ops);
    const dn = await donSvc.create({
      donor_id: u1.id,
      donor_name: 'Maria',
      value: 100,
      method: 'pix',
      status: 'pendente',
      date: '2026-05-01T10:00:00.000Z',
      created_at: '',
    } as never);
    await donSvc.confirmDonation(dn.id);
    expect(await donSvc.getDonationsByStatus('confirmado')).toHaveLength(1);
    expect(await donSvc.getDonationsByDonor(u1.id)).toHaveLength(1);
    expect(await donSvc.getDonationsByMethod('pix')).toHaveLength(1);
    expect(await donSvc.getTotalByPeriod('2026-05-01', '2026-05-02')).toBe(100);
    await donSvc.cancelDonation(dn.id);

    const matSvc = new MaterialService(ops);
    await matSvc.create({
      title: 'Apostila',
      category: 'formacao',
      type: 'pdf',
      target_audience: ['recantiano'],
      created_by: u1.id,
      created_at: '',
    } as never);
    expect(await matSvc.getMaterialsByCategory('formacao')).toHaveLength(1);
    expect(await matSvc.getMaterialsByType('pdf')).toHaveLength(1);
    expect(await matSvc.getMaterialsByRole('recantiano')).toHaveLength(1);
    expect(await matSvc.getMaterialsByCreator(u1.id)).toHaveLength(1);

    const pageSvc = new ContentPageService(ops);
    await pageSvc.create({
      title: 'Sobre',
      slug: '/sobre',
      is_published: true,
      blocks: [],
      created_at: '',
    } as unknown as Omit<CMSPage, 'id'>);
    expect(await pageSvc.getAll()).toHaveLength(1);
    expect((await pageSvc.getBySlug('/sobre'))?.slug).toBe('/sobre');
    expect(await pageSvc.listPublished()).toHaveLength(1);
    expect(await pageSvc.listPublic()).toHaveLength(1);
    expect(await pageSvc.slugExists('/sobre')).toBe(true);

    const modSvc = new ModConfigService(ops);
    const modRec = await modSvc.create({
      modId: 'HeroMission',
      category: 'hero',
      title: 'Hero',
      enabled: true,
    } as never);
    expect(await modSvc.listByCategory('hero')).toHaveLength(1);
    expect(await modSvc.getByModId(modRec.id)).toBeTruthy();

    const acompSvc = new AcompanhamentoService({
      ops,
      queryOrderedByRecantiano: async () => [],
      queryOrderedByMissionario: async () => [],
    });
    await acompSvc.create({
      recantiano_id: u2.id,
      missionario_id: u1.id,
      date: '2026-05-01',
      tipo: 'encontro',
      progresso: 'iniciante',
      observacoes: 'Ótimo',
      created_at: '',
    });
    expect(await acompSvc.getByTipo('encontro')).toHaveLength(1);
    expect(await acompSvc.getByProgresso('iniciante')).toHaveLength(1);
    expect(await acompSvc.getByRecantiano(u2.id)).toEqual([]);
    expect(await acompSvc.getByMissionario(u1.id)).toEqual([]);
    expect(await acompSvc.getLastAcompanhamento(u2.id)).toBeNull();
  });

  it('AuthService e createUserProfile cobrem auth, perfis e fallbacks offline', async () => {
    const usersStore = new Map<string, FirebaseUser>([
      [
        'u1',
        {
          id: 'u1',
          name: 'Ana',
          email: 'ana@recanto.org',
          role: 'admin',
          created_at: '2025-01-01',
        },
      ],
    ]);
    const savedProfile = await createUserProfile(
      'u-new',
      'Pedro',
      'pedro@recanto.org',
      'recantiano',
      null,
      '2000-01-01',
      {
        getByUid: async (uid) => usersStore.get(uid) ?? null,
        findByEmail: async () => ({
          id: 'prov-1',
          name: 'Pedro Prov',
          email: 'pedro@recanto.org',
          role: 'visitante',
          created_at: '',
        }),
        deleteProvisionalById: async (id) => {
          usersStore.delete(id);
        },
        saveProfile: async (uid, data) => {
          usersStore.set(uid, data);
        },
      },
    );
    expect(savedProfile.id).toBe('u-new');

    let currentAuthUser: AuthUserMinimal | null = {
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@recanto.org',
      photoURL: null,
    };
    let offline = false;
    let authErr: unknown = null;
    const ops: AuthServiceOps = {
      getCurrentAuthUser: () => currentAuthUser,
      createUserWithEmail: async () => {
        if (authErr) throw authErr;
        return { user: { uid: 'u2', email: 'novo@recanto.org' } };
      },
      signInWithEmail: async () => {
        if (authErr) throw authErr;
        return { user: { uid: 'u1', email: 'ana@recanto.org' } };
      },
      signInWithProviderPopup: async (prov) => {
        if (authErr) throw authErr;
        if (prov === 'twitter') throw new Error('Provedor indisponível');
        return { user: { uid: 'u1', email: 'ana@recanto.org', photoURL: 'https://img/p.png' } };
      },
      linkCurrentWithGoogle: async () => {
        if (authErr) throw authErr;
      },
      updateCurrentPassword: async () => {
        if (authErr) throw authErr;
      },
      signOutCurrent: async () => {
        if (authErr) throw authErr;
        currentAuthUser = null;
      },
      onAuthChanged: (cb) => {
        void cb(null);
        void cb({ uid: 'u1', email: 'ana@recanto.org' });
        void cb({ uid: 'u-missing', email: 'miss@recanto.org' });
        offline = true;
        void cb({ uid: 'u1', email: 'ana@recanto.org' });
        offline = false;
        return () => {};
      },
      getUserDoc: async (uid) => {
        if (offline) throw new Error('offline');
        return usersStore.get(uid) ?? null;
      },
      updateUserDoc: async (uid, data) => {
        if (authErr) throw authErr;
        const cur = usersStore.get(uid);
        if (cur) usersStore.set(uid, { ...cur, ...data });
      },
      createUserProfileFn: async (uid, name, email, role) => ({
        id: uid,
        name,
        email,
        role,
        created_at: 'now',
      }),
    };

    const authSvc = new AuthService(ops);
    expect((await authSvc.register('a@b.c', '123456', 'Novo')).id).toBe('u2');
    expect((await authSvc.login('ana@recanto.org', '123'))?.id).toBe('u1');
    offline = true;
    expect((await authSvc.login('ana@recanto.org', '123'))?.role).toBeNull();
    offline = false;

    expect((await authSvc.loginWithProvider('google')).id).toBe('u1');
    await expect(authSvc.loginWithProvider('twitter')).rejects.toThrow();
    authErr = { code: 'auth/popup-blocked', message: 'blocked' };
    await expect(authSvc.loginWithProvider('facebook')).rejects.toThrow(/popup foi bloqueado/i);
    await expect(authSvc.linkGoogleAccount()).rejects.toThrow(/popup foi bloqueado/i);
    authErr = { code: 'auth/account-exists-with-different-credential', message: 'exists' };
    await expect(authSvc.loginWithProvider('google')).rejects.toThrow(/email já está cadastrado/i);
    await expect(authSvc.register('x', 'y', 'z')).rejects.toThrow('exists');
    await expect(authSvc.login('x', 'y')).rejects.toThrow('exists');
    await expect(authSvc.createLocalPassword('abc')).rejects.toThrow('exists');
    await expect(authSvc.logout()).rejects.toEqual(authErr);
    await expect(authSvc.updateProfilePicture('u1', 'https://a.png')).rejects.toEqual(authErr);
    authErr = null;

    await authSvc.linkGoogleAccount();
    await authSvc.createLocalPassword('123456');
    await authSvc.updateProfilePicture('u1', 'https://cdn/x.png');
    expect((await authSvc.getCurrentUser())?.id).toBe('u1');
    currentAuthUser = { uid: 'u-ghost', email: 'ghost@recanto.org' };
    expect((await authSvc.getCurrentUser())?.id).toBe('u-ghost');
    offline = true;
    expect(await authSvc.getCurrentUser()).toBeNull();
    offline = false;
    await authSvc.logout();
    expect(await authSvc.getCurrentUser()).toBeNull();

    const stateSeen: Array<FirebaseUser | null> = [];
    const unsubAuth = authSvc.onAuthStateChange((u) => stateSeen.push(u));
    await new Promise((r) => setTimeout(r, 10));
    unsubAuth();
    expect(stateSeen.length).toBeGreaterThanOrEqual(3);
  });

  it('MenuConfigService e AppConfigService operam via DI', async () => {
    let savedMenu: MenuConfig | null = null;
    const menuSvc = new MenuConfigService({
      get: async () => savedMenu,
      save: async (d) => {
        savedMenu = { ...d, id: 'main_menu' };
      },
    });
    await menuSvc.initializeFromDefault([{ title: 'Início', url: '/' }]);
    await menuSvc.publish();
    await menuSvc.unpublish();
    expect((await menuSvc.get())?.is_published).toBe(false);

    const cfgSvc = new AppConfigService((async (_u, init) => {
      if (init?.method === 'POST') return { ok: false, statusText: 'Bad' } as Response;
      return { ok: false } as Response;
    }) as typeof fetch);
    const defCfg = await cfgSvc.getGlobalConfig();
    expect(defCfg.dashboard_theme_light).toBe('recanto-light');
    await expect(cfgSvc.updateGlobalConfig({ dashboard_theme_dark: 'dark' })).rejects.toThrow();
  });
});
