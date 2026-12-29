import {
  CommunityService,
  type CommunityServiceDeps,
} from '@/application/community/CommunityService.core';
import type { RecordVersionInput } from '@/application/content-versions/ContentVersionService.core';
import type {
  CommunityCategory,
  CommunityPost,
  CommunityReply,
  PollVote,
} from '@/domain/community/types';

function makeCommunitySetup() {
  const posts: CommunityPost[] = [];
  const replies: CommunityReply[] = [];
  const categories: CommunityCategory[] = [];
  const votes: PollVote[] = [];
  const versions: RecordVersionInput[] = [];
  let seq = 1;

  const deps: CommunityServiceDeps = {
    posts: {
      async findGlobal() {
        return posts.filter((p) => p.visibility.scope === 'global');
      },
      async findByTrack(trackId) {
        return posts.filter(
          (p) => p.visibility.scope === 'track' && p.visibility.track_id === trackId,
        );
      },
      async findByModule(trackId, moduleId) {
        return posts.filter(
          (p) =>
            p.visibility.scope === 'module' &&
            p.visibility.track_id === trackId &&
            p.visibility.module_id === moduleId,
        );
      },
      async findByLesson(trackId, lessonId) {
        return posts.filter(
          (p) =>
            p.visibility.scope === 'lesson' &&
            p.visibility.track_id === trackId &&
            p.visibility.lesson_id === lessonId,
        );
      },
      async findAll() {
        return [...posts];
      },
      async create(data) {
        const p: CommunityPost = { id: `p-${seq++}`, ...data };
        posts.push(p);
        return p;
      },
      async get(id) {
        return posts.find((p) => p.id === id) ?? null;
      },
      async update(id, data) {
        const idx = posts.findIndex((p) => p.id === id);
        if (idx < 0) return null;
        posts[idx] = { ...posts[idx], ...data };
        return posts[idx];
      },
    },
    replies: {
      async create(data) {
        const r: CommunityReply = { id: `r-${seq++}`, ...data };
        replies.push(r);
        return r;
      },
      async get(id) {
        return replies.find((r) => r.id === id) ?? null;
      },
      async update(id, data) {
        const idx = replies.findIndex((r) => r.id === id);
        if (idx < 0) return null;
        replies[idx] = { ...replies[idx], ...data };
        return replies[idx];
      },
      async findByPost(postId) {
        return replies.filter((r) => r.post_id === postId);
      },
    },
    categories: {
      async listAll() {
        return [...categories];
      },
      async create(data) {
        const c: CommunityCategory = { id: `cat-${seq++}`, ...data };
        categories.push(c);
        return c;
      },
      async update(id, data) {
        const idx = categories.findIndex((c) => c.id === id);
        if (idx < 0) return null;
        categories[idx] = { ...categories[idx], ...data };
        return categories[idx];
      },
      async delete(id) {
        const idx = categories.findIndex((c) => c.id === id);
        if (idx >= 0) categories.splice(idx, 1);
      },
    },
    pollVotes: {
      async castVote(pollId, userId, optionId) {
        const existing = votes.find((v) => v.poll_id === pollId && v.user_id === userId);
        if (existing) {
          existing.option_id = optionId;
          return existing;
        }
        const created: PollVote = {
          id: `v-${seq++}`,
          poll_id: pollId,
          user_id: userId,
          option_id: optionId,
          voted_at: '2026-01-01T00:00:00.000Z',
        };
        votes.push(created);
        return created;
      },
      async listByPoll(pollId) {
        return votes.filter((v) => v.poll_id === pollId);
      },
      async findByUser(pollId, userId) {
        return votes.find((v) => v.poll_id === pollId && v.user_id === userId) ?? null;
      },
    },
    contentVersions: {
      async record(input) {
        versions.push(input);
      },
    },
  };
  return { svc: new CommunityService(deps), posts, replies, categories, votes, versions };
}

describe('application/community/CommunityService full branch coverage', () => {
  it('handles posts by scope, categories CRUD, replies, and polls voting/tallies', async () => {
    const { svc } = makeCommunitySetup();

    // Categories
    await expect(svc.saveCategory({ name: '   ', created_by: 'u1' })).rejects.toThrow(
      'Nome da categoria vazio',
    );
    await expect(
      svc.saveCategory({ id: 'missing', name: 'Valido', created_by: 'u1' }),
    ).rejects.toThrow('Categoria não encontrada');
    const cat = await svc.saveCategory({ name: 'Liturgia', created_by: 'u1' });
    const catEdited = await svc.saveCategory({ id: cat.id, name: 'Liturgia II', created_by: 'u1' });
    expect(catEdited.name).toBe('Liturgia II');
    expect(await svc.listCategories()).toHaveLength(1);
    await svc.deleteCategory(cat.id);
    expect(await svc.listCategories()).toHaveLength(0);

    // Posts & scopes
    await expect(
      svc.createPost({
        kind: 'forum',
        title: 'ab',
        body: '',
        visibility: { scope: 'global' },
        created_by: 'u1',
        created_by_name: 'Ana',
      }),
    ).rejects.toThrow();

    const pGlobal = await svc.createPost({
      kind: 'forum',
      title: 'Dúvida Geral',
      body: 'Corpo do post global válido',
      visibility: { scope: 'global' },
      created_by: 'u1',
      created_by_name: 'Ana',
    });
    await svc.createPost({
      kind: 'forum',
      title: 'Post Trilha',
      body: 'Corpo da trilha válido',
      visibility: { scope: 'track', track_id: 't1' },
      created_by: 'u1',
      created_by_name: 'Ana',
    });
    await svc.createPost({
      kind: 'forum',
      title: 'Post Módulo',
      body: 'Corpo do módulo válido',
      visibility: { scope: 'module', track_id: 't1', module_id: 'm1' },
      created_by: 'u1',
      created_by_name: 'Ana',
    });
    await svc.createPost({
      kind: 'forum',
      title: 'Post Aula',
      body: 'Corpo da aula válido',
      visibility: { scope: 'lesson', track_id: 't1', lesson_id: 'l1' },
      created_by: 'u1',
      created_by_name: 'Ana',
    });

    expect(await svc.listByScope({ scope: 'global' })).toHaveLength(1);
    expect(await svc.listByScope({ scope: 'track', track_id: 't1' })).toHaveLength(1);
    expect(
      await svc.listByScope({ scope: 'module', track_id: 't1', module_id: 'm1' }),
    ).toHaveLength(1);
    expect(
      await svc.listByScope({ scope: 'lesson', track_id: 't1', lesson_id: 'l1' }),
    ).toHaveLength(1);
    expect(await svc.listAllAggregated()).toHaveLength(4);

    // Reply & error branches
    await expect(svc.reply(pGlobal.id, '   ', 'u1', 'Ana')).rejects.toThrow('Resposta vazia');
    await expect(svc.updatePost('missing', 'u1', { body: 'x' })).rejects.toThrow(
      'Post não encontrado',
    );
    await expect(svc.updateReply('missing', 'u1', 'x')).rejects.toThrow('Resposta não encontrada');

    const rep = await svc.reply(pGlobal.id, 'Resposta 1', 'u2', 'Pedro');
    expect(await svc.listReplies(pGlobal.id)).toHaveLength(1);
    expect(rep.body).toBe('Resposta 1');

    // Polls
    const poll = await svc.createPost({
      kind: 'poll',
      title: 'Enquete Horário',
      body: 'Qual melhor horário para o terço?',
      visibility: { scope: 'global' },
      poll_options: [
        { id: 'opt1', label: '19h' },
        { id: 'opt2', label: '20h' },
      ],
      poll_closes_at: '2099-01-01T00:00:00.000Z',
      created_by: 'u1',
      created_by_name: 'Ana',
    });
    const closedPoll = await svc.createPost({
      kind: 'poll',
      title: 'Enquete Fechada',
      body: 'Encerrada anteriormente',
      visibility: { scope: 'global' },
      poll_options: [
        { id: 'opt1', label: 'A' },
        { id: 'opt2', label: 'B' },
      ],
      poll_closes_at: '2020-01-01T00:00:00.000Z',
      created_by: 'u1',
      created_by_name: 'Ana',
    });

    await expect(svc.castVote('missing', 'u1', 'opt1')).rejects.toThrow('Enquete não encontrada');
    await expect(svc.castVote(pGlobal.id, 'u1', 'opt1')).rejects.toThrow('não é uma enquete');
    await expect(svc.castVote(closedPoll.id, 'u1', 'opt1')).rejects.toThrow('Enquete encerrada');
    await expect(svc.castVote(poll.id, 'u1', 'invalid-opt')).rejects.toThrow('Opção inválida');
    await expect(svc.getTally(pGlobal.id)).rejects.toThrow('Enquete não encontrada');

    await svc.castVote(poll.id, 'u1', 'opt1');
    expect(await svc.getUserVote(poll.id, 'u1')).toBe('opt1');
    expect(await svc.getUserVote(poll.id, 'u99')).toBeNull();
    const tallyRes = await svc.getTally(poll.id);
    expect(tallyRes.tally[0].count).toBe(1);
  });
});
