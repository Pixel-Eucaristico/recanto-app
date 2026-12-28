import {
  CommunityCategory,
  CommunityPost,
  CommunityReply,
  CommunityVisibility,
  PollOption,
  PollTally,
} from '@/domain/community/types';
import { CommunityPostEntity } from '@/domain/community/entities/CommunityPost';
import { CommunityCategoryEntity } from '@/domain/community/entities/CommunityCategory';
import { PollEntity } from '@/domain/community/entities/Poll';
import type { CommunityPostRepository } from '@/infrastructure/community/CommunityPostRepository';
import type { CommunityReplyRepository } from '@/infrastructure/community/CommunityReplyRepository';
import type { CommunityCategoryRepository } from '@/infrastructure/community/CommunityCategoryRepository';
import type { PollVoteRepository } from '@/infrastructure/community/PollVoteRepository';
import type { RecordVersionInput } from '@/application/content-versions/ContentVersionService';

export interface IContentVersionRecorder {
  record(input: RecordVersionInput): Promise<unknown>;
}

export interface CommunityServiceDeps {
  posts: Pick<
    CommunityPostRepository,
    | 'findGlobal'
    | 'findByTrack'
    | 'findByModule'
    | 'findByLesson'
    | 'findAll'
    | 'create'
    | 'get'
    | 'update'
  >;
  replies: Pick<CommunityReplyRepository, 'create' | 'get' | 'update' | 'findByPost'>;
  categories: Pick<CommunityCategoryRepository, 'listAll' | 'create' | 'update' | 'delete'>;
  pollVotes: Pick<PollVoteRepository, 'castVote' | 'listByPoll' | 'findByUser'>;
  contentVersions: IContentVersionRecorder;
}

/**
 * Extrai `track_id`/`lesson_id` de uma visibilidade de post pra denormalizar em
 * `content_versions`. Escopo global não tem trilha — a versão fica visível só ao
 * dono e ao admin, que é o comportamento correto.
 */
function scopeRefs(visibility?: CommunityVisibility): { track_id?: string; lesson_id?: string } {
  if (!visibility || visibility.scope === 'global') return {};
  return {
    track_id: visibility.track_id,
    lesson_id: visibility.scope === 'lesson' ? visibility.lesson_id : undefined,
  };
}

export interface CreatePostInput {
  kind: CommunityPost['kind'];
  title: string;
  body: string;
  visibility: CommunityVisibility;
  category_id?: string;
  poll_options?: PollOption[];
  poll_closes_at?: string;
  created_by: string;
  created_by_name: string;
}

export interface SaveCategoryInput {
  id?: string;
  name: string;
  slug?: string;
  description?: string;
  icon?: string;
  order?: number;
  course_track_id?: string;
  course_lesson_id?: string;
  created_by: string;
}

export class CommunityService {
  constructor(private readonly deps: CommunityServiceDeps) {}

  async listByScope(scope: CommunityVisibility): Promise<CommunityPost[]> {
    if (scope.scope === 'global') return this.deps.posts.findGlobal();
    if (scope.scope === 'track') return this.deps.posts.findByTrack(scope.track_id);
    if (scope.scope === 'module')
      return this.deps.posts.findByModule(scope.track_id, scope.module_id);
    return this.deps.posts.findByLesson(scope.track_id, scope.lesson_id);
  }

  /** Usado pelo fórum home — agrega posts de todos os escopos (global + cursos). */
  async listAllAggregated(): Promise<CommunityPost[]> {
    return this.deps.posts.findAll();
  }

  async createPost(input: CreatePostInput): Promise<CommunityPost> {
    const now = new Date().toISOString();
    const draft: CommunityPost = {
      id: '',
      kind: input.kind,
      title: input.title.trim(),
      body: input.body.trim(),
      visibility: input.visibility,
      category_id: input.category_id,
      poll_options: input.kind === 'poll' ? input.poll_options : undefined,
      poll_closes_at: input.kind === 'poll' ? input.poll_closes_at : undefined,
      is_pinned: false,
      is_locked: false,
      created_by: input.created_by,
      created_by_name: input.created_by_name,
      created_at: now,
    };
    const errors = CommunityPostEntity.validate(draft);
    if (errors.length > 0) throw new Error(errors.join(' '));
    const { id: _id, ...payload } = draft;
    return this.deps.posts.create(payload);
  }

  async listCategories(): Promise<CommunityCategory[]> {
    return this.deps.categories.listAll();
  }

  async saveCategory(input: SaveCategoryInput): Promise<CommunityCategory> {
    const now = new Date().toISOString();
    const name = input.name.trim();
    if (name.length === 0) throw new Error('Nome da categoria vazio.');
    const slug = input.slug?.trim() || CommunityCategoryEntity.slugify(name);
    const draft: CommunityCategory = {
      id: input.id ?? '',
      slug,
      name,
      description: input.description,
      icon: input.icon,
      order: input.order ?? 0,
      course_track_id: input.course_track_id,
      course_lesson_id: input.course_lesson_id,
      is_locked: true,
      created_at: now,
      created_by: input.created_by,
    };
    const errors = CommunityCategoryEntity.validate(draft);
    if (errors.length > 0) throw new Error(errors.join(' '));
    if (input.id) {
      const updated = await this.deps.categories.update(input.id, {
        slug: draft.slug,
        name: draft.name,
        description: draft.description,
        icon: draft.icon,
        order: draft.order,
        course_track_id: draft.course_track_id,
        course_lesson_id: draft.course_lesson_id,
      });
      if (!updated) throw new Error('Categoria não encontrada.');
      return updated;
    }
    const { id: _id, ...payload } = draft;
    return this.deps.categories.create(payload);
  }

  async deleteCategory(id: string): Promise<void> {
    return this.deps.categories.delete(id);
  }

  async reply(
    postId: string,
    body: string,
    userId: string,
    userName: string,
    parentReplyId?: string,
  ): Promise<CommunityReply> {
    const trimmed = body.trim();
    if (trimmed.length === 0) throw new Error('Resposta vazia.');
    const { id: _id, ...payload } = {
      id: '',
      post_id: postId,
      body: trimmed,
      parent_reply_id: parentReplyId,
      created_by: userId,
      created_by_name: userName,
      created_at: new Date().toISOString(),
    } as CommunityReply;
    return this.deps.replies.create(payload);
  }

  /**
   * Edita post + grava versão anterior em content_versions.
   * Apenas autor pode editar (regra firestore + validação aqui).
   */
  async updatePost(
    postId: string,
    userId: string,
    patch: { title?: string; body?: string },
  ): Promise<CommunityPost | null> {
    const existing = await this.deps.posts.get(postId);
    if (!existing) throw new Error('Post não encontrado.');
    if (existing.created_by !== userId) throw new Error('Apenas o autor pode editar.');

    const titleChanged = patch.title !== undefined && patch.title !== existing.title;
    const bodyChanged = patch.body !== undefined && patch.body !== existing.body;
    if (!titleChanged && !bodyChanged) return existing;

    this.deps.contentVersions
      .record({
        target_collection: 'community_posts',
        target_id: postId,
        plugin_kind: 'forum_ask',
        user_id: userId,
        ...scopeRefs(existing.visibility),
        payload: { title: existing.title, body: existing.body },
        label: 'Versão anterior do post',
      })
      .catch(() => {});

    return this.deps.posts.update(postId, {
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.body !== undefined ? { body: patch.body.trim() } : {}),
    });
  }

  /**
   * Edita reply + grava versão anterior em content_versions.
   */
  async updateReply(replyId: string, userId: string, body: string): Promise<CommunityReply | null> {
    const existing = await this.deps.replies.get(replyId);
    if (!existing) throw new Error('Resposta não encontrada.');
    if (existing.created_by !== userId) throw new Error('Apenas o autor pode editar.');

    const trimmed = body.trim();
    if (trimmed === existing.body) return existing;

    // Reply não carrega escopo — herda do post pai pra que a versão fique visível
    // ao formador da trilha (ver `scopeRefs` e as rules de content_versions).
    const parent = await this.deps.posts.get(existing.post_id).catch(() => null);

    this.deps.contentVersions
      .record({
        target_collection: 'community_replies',
        target_id: replyId,
        plugin_kind: 'forum_reply',
        user_id: userId,
        ...scopeRefs(parent?.visibility),
        payload: { body: existing.body },
        label: 'Versão anterior da resposta',
      })
      .catch(() => {});

    return this.deps.replies.update(replyId, { body: trimmed });
  }

  async listReplies(postId: string): Promise<CommunityReply[]> {
    return this.deps.replies.findByPost(postId);
  }

  async castVote(pollId: string, userId: string, optionId: string): Promise<void> {
    const post = await this.deps.posts.get(pollId);
    if (!post) throw new Error('Enquete não encontrada.');
    if (post.kind !== 'poll') throw new Error('Post não é uma enquete.');
    if (PollEntity.isClosed(post)) throw new Error('Enquete encerrada.');
    const valid = (post.poll_options ?? []).some((o) => o.id === optionId);
    if (!valid) throw new Error('Opção inválida.');
    await this.deps.pollVotes.castVote(pollId, userId, optionId);
  }

  async getTally(
    pollId: string,
  ): Promise<{ post: CommunityPost; tally: PollTally[]; userVote: string | null }> {
    const post = await this.deps.posts.get(pollId);
    if (!post || post.kind !== 'poll') throw new Error('Enquete não encontrada.');
    const votes = await this.deps.pollVotes.listByPoll(pollId);
    const tally = PollEntity.tally(post.poll_options ?? [], votes);
    return { post, tally, userVote: null };
  }

  async getUserVote(pollId: string, userId: string): Promise<string | null> {
    const v = await this.deps.pollVotes.findByUser(pollId, userId);
    return v?.option_id ?? null;
  }
}
