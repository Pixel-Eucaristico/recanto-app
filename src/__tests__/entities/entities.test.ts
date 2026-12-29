import { Acompanhamento } from '@/entities/Acompanhamento';
import { Desafio } from '@/entities/Desafio';
import { DesafioRegistro } from '@/entities/DesafioRegistro';
import { Donation } from '@/entities/Donation';
import { Event } from '@/entities/Event';
import { ForumPost } from '@/entities/ForumPost';
import { ForumTopic } from '@/entities/ForumTopic';
import { Material } from '@/entities/Material';

describe('src/entities CRUD wrappers', () => {
  it('Donation, Event, Material and Acompanhamento operate consistently', async () => {
    expect(await Donation.list()).toEqual([]);
    expect(await Donation.filter({ method: 'pix' })).toEqual([]);
    const d = await Donation.create({ value: 50, method: 'pix' });
    expect(d.id).toBeTruthy();
    expect((await Donation.update('d1', { status: 'confirmado' })).status).toBe('confirmado');
    await expect(Donation.delete('d1')).resolves.toBeUndefined();

    expect(await Event.list()).toEqual([]);
    const ev = await Event.create({ title: 'Encontro' });
    expect(ev.title).toBe('Encontro');
    expect((await Event.update('e1', { title: 'Atualizado' })).title).toBe('Atualizado');
    await expect(Event.delete('e1')).resolves.toBeUndefined();

    expect(await Material.list()).toEqual([]);
    expect(await Material.get('m1')).toBeNull();
    const m = await Material.create({ title: 'Apostila', type: 'pdf' });
    expect(m.title).toBe('Apostila');
    expect((await Material.update('m1', { title: 'Revisada' })).title).toBe('Revisada');
    await expect(Material.delete('m1')).resolves.toBeUndefined();

    expect(await Acompanhamento.list()).toEqual([]);
    const ac = await Acompanhamento.create({ recantiano_id: 'r1', missionario_id: 'm1' });
    expect(ac.recantiano_id).toBe('r1');
  });

  it('Desafio, DesafioRegistro, ForumTopic and ForumPost operate consistently', async () => {
    expect(await Desafio.list()).toEqual([]);
    const des = await Desafio.create({ title: 'Caridade' });
    expect(des.title).toBe('Caridade');
    expect((await Desafio.update('c1', { pontos: 10 })).pontos).toBe(10);
    await expect(Desafio.delete('c1')).resolves.toBeUndefined();

    expect(await DesafioRegistro.list('u1')).toEqual([]);
    expect(await DesafioRegistro.filter({ recantiano_id: 'u1' })).toEqual([]);
    const reg = await DesafioRegistro.create({ recantiano_id: 'u1', desafio_id: 'd1' });
    expect(reg.created_date).toBeTruthy();
    expect((await DesafioRegistro.update('r1', { diario: 'Feito' })).diario).toBe('Feito');

    expect(await ForumTopic.list()).toEqual([]);
    const topic = await ForumTopic.create({ title: 'Tema', author_id: 'u1' });
    expect(topic.title).toBe('Tema');
    await expect(ForumTopic.delete('t1')).resolves.toBeUndefined();

    expect(await ForumPost.list('t1')).toEqual([]);
    const post = await ForumPost.create({ topic_id: 't1', author_id: 'u1', content: 'Oi' });
    expect(post.content).toBe('Oi');
  });
});
