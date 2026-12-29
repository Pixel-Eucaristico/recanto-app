import { CommunityCategoryEntity } from '@/domain/community/entities/CommunityCategory';
import { CommunityPostEntity } from '@/domain/community/entities/CommunityPost';
import { PollEntity } from '@/domain/community/entities/Poll';
import type { CommunityCategory, CommunityPost } from '@/domain/community/types';

function makePost(overrides: Partial<CommunityPost> = {}): CommunityPost {
  return {
    id: 'p1',
    kind: 'forum',
    title: 'Dúvida',
    body: 'Corpo da mensagem',
    visibility: { scope: 'global' },
    is_pinned: false,
    is_locked: false,
    created_by: 'u1',
    created_by_name: 'Maria',
    created_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('domain/community', () => {
  describe('CommunityCategoryEntity', () => {
    it('validates names and kebab-case slugs', () => {
      const valid: CommunityCategory = {
        id: 'c1',
        name: 'Oração',
        slug: 'oracao-diaria',
        order: 1,
        is_locked: false,
        created_at: '2026-01-01T00:00:00.000Z',
        created_by: 'u1',
      };
      expect(CommunityCategoryEntity.validate(valid)).toEqual([]);

      expect(CommunityCategoryEntity.validate({ ...valid, name: ' ', slug: 'Bad Slug!' })).toEqual([
        'Nome vazio.',
        'Slug precisa ter só letras minúsculas, números e hífen.',
      ]);
    });

    it('slugifies accented Portuguese strings and resolves scope priority', () => {
      expect(CommunityCategoryEntity.slugify('  Formação & Oração!! ')).toBe('formacao-oracao');

      const categories: CommunityCategory[] = [
        {
          id: 'track-cat',
          name: 'Trilha 1',
          slug: 'trilha-1',
          course_track_id: 't1',
          order: 1,
          is_locked: false,
          created_at: '2026-01-01T00:00:00.000Z',
          created_by: 'u1',
        },
        {
          id: 'lesson-cat',
          name: 'Aula 1',
          slug: 'aula-1',
          course_track_id: 't1',
          course_lesson_id: 'l1',
          order: 2,
          is_locked: false,
          created_at: '2026-01-01T00:00:00.000Z',
          created_by: 'u1',
        },
      ];

      expect(
        CommunityCategoryEntity.findForScope(categories, {
          scope: 'lesson',
          track_id: 't1',
          lesson_id: 'l1',
        })?.id,
      ).toBe('lesson-cat');

      expect(
        CommunityCategoryEntity.findForScope(categories, {
          scope: 'lesson',
          track_id: 't1',
          lesson_id: 'l-other',
        })?.id,
      ).toBe('track-cat');

      expect(
        CommunityCategoryEntity.findForScope(categories, {
          scope: 'module',
          track_id: 't1',
          module_id: 'm1',
        })?.id,
      ).toBe('track-cat');

      expect(CommunityCategoryEntity.findForScope(categories, { scope: 'global' })).toBeNull();
    });
  });

  describe('CommunityPostEntity & PollEntity', () => {
    it('validates forum posts and delegates poll validation when kind is poll', () => {
      expect(CommunityPostEntity.validate(makePost())).toEqual([]);
      expect(
        CommunityPostEntity.validate(
          makePost({
            title: ' ',
            body: '',
            kind: '' as CommunityPost['kind'],
            visibility: undefined as unknown as CommunityPost['visibility'],
          }),
        ),
      ).toEqual([
        'Título vazio.',
        'Corpo vazio.',
        'Tipo (forum/poll/wall) vazio.',
        'Visibilidade não definida.',
      ]);

      const badPoll = makePost({
        kind: 'poll',
        poll_options: [
          { id: '', label: 'Sim' },
          { id: '2', label: 'sim' },
        ],
      });
      const pollErrors = CommunityPostEntity.validate(badPoll);
      expect(pollErrors).toContain('Opções com rótulo duplicado.');
      expect(pollErrors).toContain('Opção 1: id vazio.');
      expect(PollEntity.validate(makePost({ kind: 'forum' }))).toEqual(['Post não é uma enquete.']);
    });

    it('matches post visibility across global, track, module, and lesson scopes', () => {
      expect(
        CommunityPostEntity.matchesScope(makePost({ visibility: { scope: 'global' } }), {
          scope: 'track',
          track_id: 't1',
        }),
      ).toBe(true);
      expect(
        CommunityPostEntity.matchesScope(
          makePost({ visibility: { scope: 'track', track_id: 't1' } }),
          {
            scope: 'track',
            track_id: 't1',
          },
        ),
      ).toBe(true);
      expect(
        CommunityPostEntity.matchesScope(
          makePost({ visibility: { scope: 'module', track_id: 't1', module_id: 'm1' } }),
          { scope: 'module', track_id: 't1', module_id: 'm2' },
        ),
      ).toBe(false);
      expect(
        CommunityPostEntity.matchesScope(
          makePost({ visibility: { scope: 'lesson', track_id: 't1', lesson_id: 'l1' } }),
          { scope: 'lesson', track_id: 't1', lesson_id: 'l1' },
        ),
      ).toBe(true);
      expect(
        CommunityPostEntity.matchesScope(
          makePost({ visibility: { scope: 'track', track_id: 't1' } }),
          {
            scope: 'global',
          },
        ),
      ).toBe(false);
    });

    it('checks poll closure, deterministic voteId, and vote tally percentages', () => {
      const now = new Date('2026-05-01T12:00:00.000Z');
      expect(PollEntity.isClosed(makePost(), now)).toBe(false);
      expect(
        PollEntity.isClosed(makePost({ poll_closes_at: '2026-05-01T12:00:00.000Z' }), now),
      ).toBe(true);
      expect(
        PollEntity.isClosed(makePost({ poll_closes_at: '2026-05-02T12:00:00.000Z' }), now),
      ).toBe(false);

      expect(PollEntity.voteId('poll-1', 'user-9')).toBe('poll-1_user-9');

      const options = [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ];
      expect(PollEntity.tally(options, [])).toEqual([
        { option_id: 'a', label: 'A', count: 0, percent: 0 },
        { option_id: 'b', label: 'B', count: 0, percent: 0 },
      ]);
      expect(
        PollEntity.tally(options, [
          { id: 'v1', poll_id: 'p1', option_id: 'a', user_id: 'u1', voted_at: '' },
          { id: 'v2', poll_id: 'p1', option_id: 'a', user_id: 'u2', voted_at: '' },
          { id: 'v3', poll_id: 'p1', option_id: 'b', user_id: 'u3', voted_at: '' },
        ]),
      ).toEqual([
        { option_id: 'a', label: 'A', count: 2, percent: 66.7 },
        { option_id: 'b', label: 'B', count: 1, percent: 33.3 },
      ]);
    });
  });
});
