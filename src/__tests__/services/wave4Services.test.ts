import { AcompanhamentoServiceCore } from '@/services/firebase/AcompanhamentoService.core';
import { ContentPageServerServiceCore } from '@/services/firebase/ContentPageService.server.core';
import {
  DesafioRegistroServiceCore,
  DesafioServiceCore,
} from '@/services/firebase/DesafioService.core';
import { MenuConfigServiceCore } from '@/services/firebase/MenuConfigService.core';
import { ModConfigServiceCore } from '@/services/firebase/ModConfigService.core';
import {
  deserializeRepositoryDoc,
  serializeRepositoryPayload,
  stripUndefined,
} from '@/shared/firebase/BaseRepository.core';
import type { CMSPage, MenuConfig, ModConfig } from '@/types/cms-types';
import type { AcompanhamentoRecantiano, Desafio, DesafioRegistro } from '@/types/firebase-entities';

describe('Wave 4 remaining Firebase services & BaseRepository.core', () => {
  it('AcompanhamentoServiceCore queries by recantiano, missionario, tipo and progresso', async () => {
    const items: AcompanhamentoRecantiano[] = [
      {
        id: 'a1',
        recantiano_id: 'r1',
        missionario_id: 'm1',
        date: '2026-04-02',
        tipo: 'encontro',
        observacoes: 'Bom progresso',
        progresso: 'intermediario',
        created_at: '2026-04-02T00:00:00Z',
      },
    ];

    const core = new AcompanhamentoServiceCore({
      queryOrderedByRecantiano: async (rid) => items.filter((i) => i.recantiano_id === rid),
      queryOrderedByMissionario: async (mid) => items.filter((i) => i.missionario_id === mid),
      queryByField: async (f, v) =>
        items.filter((i) => (i as unknown as Record<string, unknown>)[f] === v),
    });

    expect((await core.getLastAcompanhamento('r1'))?.id).toBe('a1');
    expect(await core.getLastAcompanhamento('missing')).toBeNull();
    expect(await core.getByMissionario('m1')).toHaveLength(1);
    expect(await core.getByTipo('encontro')).toHaveLength(1);
    expect(await core.getByProgresso('intermediario')).toHaveLength(1);
  });

  it('DesafioServiceCore and DesafioRegistroServiceCore filter, complete and total points', async () => {
    const desafios: Desafio[] = [
      {
        id: 'des-1',
        title: 'Visita',
        description: 'Desc',
        category: 'compaixao',
        difficulty: 'medio',
        points: 25,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    const registros: DesafioRegistro[] = [
      {
        id: 'reg-1',
        desafio_id: 'des-1',
        recantiano_id: 'r1',
        completed: false,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];

    const desafioCore = new DesafioServiceCore({
      queryByField: async (f, v) =>
        desafios.filter((d) => (d as unknown as Record<string, unknown>)[f] === v),
      get: async (id) => desafios.find((d) => d.id === id) ?? null,
    });

    const registroCore = new DesafioRegistroServiceCore(
      {
        queryByField: async (f, v) =>
          registros.filter((r) => (r as unknown as Record<string, unknown>)[f] === v),
        update: async (id, patch) => {
          const idx = registros.findIndex((r) => r.id === id);
          if (idx < 0) return null;
          registros[idx] = { ...registros[idx], ...patch };
          return registros[idx];
        },
      },
      () => '2026-05-01T00:00:00.000Z',
    );

    expect(await desafioCore.getByCategory('compaixao')).toHaveLength(1);
    expect(await desafioCore.getByDifficulty('medio')).toHaveLength(1);

    expect(await registroCore.getByDesafio('des-1')).toHaveLength(1);
    expect(await registroCore.hasCompleted('r1', 'des-1')).toBe(false);

    const done = await registroCore.completeDesafio('reg-1', 'Muito bom');
    expect(done?.completed).toBe(true);
    expect(await registroCore.hasCompleted('r1', 'des-1')).toBe(true);
    expect(await registroCore.getTotalPoints('r1', desafioCore)).toBe(25);
  });

  it('ModConfigServiceCore, MenuConfigServiceCore and ContentPageServerServiceCore execute CRUD and transforms', async () => {
    const mods: ModConfig[] = [
      { id: 'Hero', name: 'Hero', category: 'hero', props_schema: {} } as ModConfig,
    ];
    const modCore = new ModConfigServiceCore({
      queryByField: async (f, v) =>
        mods.filter((m) => (m as unknown as Record<string, unknown>)[f] === v),
    });
    expect(await modCore.listByCategory('hero')).toHaveLength(1);
    expect((await modCore.getByModId('Hero'))?.id).toBe('Hero');
    expect(await modCore.getByModId('missing')).toBeNull();

    let storedMenu: MenuConfig | null = null;
    let seq = 1;
    const menuCore = new MenuConfigServiceCore(
      {
        get: async () => storedMenu,
        save: async (data) => {
          storedMenu = data;
        },
      },
      () => '2026-05-01T10:00:00.000Z',
      () => `item-${seq++}`,
    );

    await expect(menuCore.publish()).rejects.toThrow('Menu config not found');
    await expect(menuCore.unpublish()).rejects.toThrow('Menu config not found');

    const IconComponent = function Heart() {};
    const initialized = await menuCore.initializeFromDefault([
      {
        title: 'Sobre',
        url: '/sobre',
        icon: IconComponent,
        items: [{ title: 'Historia', url: '/sobre#historia', description: 'Origem' }],
      },
    ]);
    expect(initialized.is_published).toBe(false);
    expect(initialized.items[0].icon).toBe('Heart');
    expect(initialized.items[0].items?.[0].id).toBe('item-2');

    await menuCore.publish();
    expect((await menuCore.get())?.is_published).toBe(true);
    await menuCore.unpublish();
    expect((await menuCore.get())?.is_published).toBe(false);

    const pages: CMSPage[] = [
      {
        id: 'pg1',
        slug: '/sobre',
        title: 'Sobre',
        blocks: [],
        is_published: true,
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    const serverPages = new ContentPageServerServiceCore({
      queryBySlug: async (slug) => pages.find((p) => p.slug === slug) ?? null,
      queryPublished: async () => pages.filter((p) => p.is_published),
      getById: async (id) => pages.find((p) => p.id === id) ?? null,
    });
    expect((await serverPages.getBySlug('/sobre'))?.id).toBe('pg1');
    expect(await serverPages.listPublished()).toHaveLength(1);
    expect((await serverPages.getById('pg1'))?.title).toBe('Sobre');

    const errorServerPages = new ContentPageServerServiceCore({
      queryBySlug: async () => {
        throw new Error('err');
      },
      queryPublished: async () => {
        throw new Error('err');
      },
      getById: async () => {
        throw new Error('err');
      },
    });
    expect(await errorServerPages.getBySlug('/x')).toBeNull();
    expect(await errorServerPages.listPublished()).toEqual([]);
    expect(await errorServerPages.getById('x')).toBeNull();
  });

  it('BaseRepository.core recursively strips undefined and serializes/deserializes documents', () => {
    const cleaned = stripUndefined({
      name: 'Teste',
      drop: undefined,
      arr: [1, undefined, { keep: 'ok', omit: undefined }],
      nested: { a: null, b: undefined },
    });
    expect(cleaned).toEqual({
      name: 'Teste',
      arr: [1, { keep: 'ok' }],
      nested: { a: null },
    });

    const payload = serializeRepositoryPayload(
      { title: 'X', empty: undefined },
      '2026-01-01T00:00:00Z',
    );
    expect(payload).toEqual({ title: 'X', updated_at: '2026-01-01T00:00:00Z' });
    expect(
      deserializeRepositoryDoc<{ id: string; title: string }>('doc-1', { title: 'X' }),
    ).toEqual({
      id: 'doc-1',
      title: 'X',
    });
  });
});
