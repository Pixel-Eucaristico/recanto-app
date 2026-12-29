import { FlashcardEntity } from '@/domain/flashcards/entities/Flashcard';
import { MindMapEntity } from '@/domain/mind-maps/entities/MindMap';
import {
  REFLECTION_MAX_LENGTH,
  REFLECTION_MIN_LENGTH,
  ReflectionEntity,
} from '@/domain/spiritual-notebook/entities/Reflection';
import {
  SKIP_TOLERANCE_SECONDS,
  VideoSessionEntity,
} from '@/domain/video-player/entities/VideoSession';

describe('domain/flashcards', () => {
  it('validates cards and decks, computes fractional score, and builds review records', () => {
    expect(FlashcardEntity.validateCard({ id: 'c1', front: 'Q', back: 'A' })).toEqual([]);
    expect(
      FlashcardEntity.validateCard({
        id: 'c2',
        front: '',
        back: '',
        image_url: 'img1',
        image_url_back: 'img2',
      }),
    ).toEqual([]);
    expect(FlashcardEntity.validateCard({ id: 'c3', front: '', back: '' })).toHaveLength(2);

    expect(
      FlashcardEntity.validateDeck({
        title: 'Ab',
        cards: [{ id: 'c1', front: '', back: 'ok' }],
      }),
    ).toEqual([
      'Título deve ter ao menos 3 caracteres.',
      'Card 1: Frente vazia — adicione texto ou imagem.',
    ]);

    expect(FlashcardEntity.validateDeck({ title: 'Deck válido', cards: [] })).toEqual([
      'Deck precisa de ao menos 1 card.',
    ]);

    expect(FlashcardEntity.score({}, 0)).toEqual({ correct: 0, total: 0, score: 0 });
    expect(FlashcardEntity.score({ c1: 'correct', c2: 'wrong', c3: 'correct' }, 3)).toEqual({
      correct: 2,
      total: 3,
      score: 66.67,
    });

    const review = FlashcardEntity.fromReview(
      { user_id: 'u1', deck_id: 'd1', lesson_id: 'l1', answers: { c1: 'correct' } },
      2,
    );
    expect(review).toMatchObject({ correct_count: 1, total_count: 2, score: 50 });
    expect(typeof review.reviewed_at).toBe('string');
  });
});

describe('domain/mind-maps', () => {
  it('validates template root uniqueness and edges, finds root, and clones state', () => {
    expect(
      MindMapEntity.validateTemplate({
        title: 'Mapa da Misericórdia',
        nodes: {
          r: { id: 'r', label: 'Raiz', is_root: true },
          n2: { id: 'n2', label: 'Filho' },
        },
        edges: {
          e1: { id: 'e1', source: 'r', target: 'n2' },
        },
      }),
    ).toEqual([]);

    const bad = MindMapEntity.validateTemplate({
      title: 'AB',
      nodes: {
        a: { id: 'a', label: 'A', is_root: true },
        b: { id: 'b', label: 'B', is_root: true },
      },
      edges: { e1: { id: 'e1', source: 'a', target: 'missing' } },
    });
    expect(bad).toContain('Título com no mínimo 3 caracteres.');
    expect(bad).toContain('Só pode haver UM nó raiz.');
    expect(bad).toContain('Edge 1: referência inválida (source/target inexistente).');
    expect(MindMapEntity.validateTemplate({ title: 'Vazio', nodes: {}, edges: {} })).toEqual([
      'Precisa de ao menos 1 nó raiz.',
      'Marque um nó como raiz (is_root).',
    ]);

    expect(MindMapEntity.findRoot({ a: { id: 'a', label: 'A' } })).toBeNull();
    const template = {
      id: 'm1',
      lesson_id: 'l1',
      title: 'T',
      nodes: { r: { id: 'r', label: 'R', is_root: true } },
      edges: {},
      positions: { r: { x: 10, y: 20 } },
      created_at: '2026-01-01T00:00:00.000Z',
      created_by: 'u1',
    };
    expect(MindMapEntity.findRoot(template.nodes)?.id).toBe('r');
    expect(MindMapEntity.cloneForStudent(template)).toEqual({
      nodes: template.nodes,
      edges: template.edges,
      positions: template.positions,
    });
  });
});

describe('domain/spiritual-notebook/Reflection', () => {
  it('validates min/max lengths, transitions, labels, previews, and drafts', () => {
    const validContent = 'a'.repeat(REFLECTION_MIN_LENGTH);
    expect(ReflectionEntity.validate(validContent)).toEqual({ valid: true, errors: [] });
    expect(ReflectionEntity.canSubmit(validContent)).toBe(true);
    expect(ReflectionEntity.canSubmit('curta')).toBe(false);
    expect(ReflectionEntity.validate('a'.repeat(REFLECTION_MAX_LENGTH + 1)).valid).toBe(false);

    expect(ReflectionEntity.canTransition('draft', 'submitted')).toBe(true);
    expect(ReflectionEntity.canTransition('draft', 'reviewed')).toBe(false);
    expect(ReflectionEntity.canTransition('submitted', 'reviewed')).toBe(true);
    expect(ReflectionEntity.canTransition('reviewed', 'submitted')).toBe(false);
    expect(ReflectionEntity.canTransition('reviewed', 'reviewed')).toBe(true);

    expect(ReflectionEntity.statusLabel('draft')).toBe('Rascunho');
    expect(ReflectionEntity.statusLabel('submitted')).toBe('Enviada');
    expect(ReflectionEntity.statusLabel('reviewed')).toBe('Revisada');

    expect(ReflectionEntity.preview(' curto ')).toBe('curto');
    expect(ReflectionEntity.preview('x'.repeat(210), 10)).toBe('xxxxxxxxxx…');

    const draft = ReflectionEntity.newDraft({
      user_id: 'u1',
      lesson_id: 'l1',
      lesson_title: 'Aula 1',
      module_title: 'M1',
      track_id: 't1',
      track_title: 'T1',
      content: validContent,
      updated_at: '2026-01-01T00:00:00.000Z',
    });
    expect(draft.status).toBe('draft');
    expect(typeof draft.created_at).toBe('string');
  });
});

describe('domain/video-player/VideoSession', () => {
  it('tracks watch ticks within skip tolerance, ignores forward/backward jumps, and computes lock states', () => {
    let s = VideoSessionEntity.from({ userId: 'u1', lessonId: 'l1', minWatchPercent: 80 });
    expect(s.watchSeconds).toBe(0);
    expect(VideoSessionEntity.lockState(s)).toBe('locked');
    expect(VideoSessionEntity.maxAllowedSeekSeconds(s)).toBe(SKIP_TOLERANCE_SECONDS);

    // Normal 2s tick
    s = VideoSessionEntity.tick(s, { currentTime: 2, duration: 10 });
    expect(s.watchSeconds).toBe(2);
    expect(s.watchPercent).toBe(20);

    // Forward skip > tolerance: does not accumulate watchSeconds, updates lastPositionSeconds
    s = VideoSessionEntity.tick(s, { currentTime: 9, duration: 10 });
    expect(s.watchSeconds).toBe(2);
    expect(s.lastPositionSeconds).toBe(9);

    // Backward jump: does not accumulate
    s = VideoSessionEntity.tick(s, { currentTime: 2, duration: 10 });
    expect(s.watchSeconds).toBe(2);

    // Unlock via minWatchSeconds
    const viaSeconds = VideoSessionEntity.from({
      userId: 'u1',
      lessonId: 'l1',
      minWatchPercent: 80,
      minWatchSeconds: 10,
      watchSeconds: 10,
      watchPercent: 10,
    });
    expect(VideoSessionEntity.isMinimumReached(viaSeconds)).toBe(true);
    expect(VideoSessionEntity.lockState(viaSeconds)).toBe('unlockable');
    expect(
      VideoSessionEntity.lockState({ ...viaSeconds, completedAt: '2026-01-01T00:00:00.000Z' }),
    ).toBe('unlocked');
  });
});
