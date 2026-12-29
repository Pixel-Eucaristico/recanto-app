import { ClassifyEntity } from '@/domain/quiz/entities/questionTypes/Classify';
import { FillBlankEntity } from '@/domain/quiz/entities/questionTypes/FillBlank';
import { MatchingEntity } from '@/domain/quiz/entities/questionTypes/Matching';
import { SequenceEntity } from '@/domain/quiz/entities/questionTypes/Sequence';
import { QuizEntity } from '@/domain/quiz/entities/Quiz';
import { QuizAttemptEntity } from '@/domain/quiz/entities/QuizAttempt';
import type {
  ClassifyQuestion,
  FillBlankQuestion,
  MatchingQuestion,
  MultipleChoiceQuestion,
  Quiz,
  SequenceQuestion,
} from '@/domain/quiz/types';

const mcQ: MultipleChoiceQuestion = {
  id: 'q-mc',
  kind: 'multiple_choice',
  text: 'Qual é a primeira virtude?',
  options: [
    { id: 'o1', text: 'Fé', is_correct: true },
    { id: 'o2', text: 'Nenhuma', is_correct: false },
  ],
};

const fbQ: FillBlankQuestion = {
  id: 'q-fb',
  kind: 'fill_blank',
  text: 'Complete:',
  template: 'Deus é {{amor,caridade}} e {{paz}}.',
  blanks: [{ accepted: ['amor', 'caridade'] }, { accepted: ['paz'] }],
};

const matchQ: MatchingQuestion = {
  id: 'q-match',
  kind: 'matching',
  text: 'Relacione:',
  pairs: [
    { id: 'p1', left: '1', right: 'Um' },
    { id: 'p2', left: '2', right: 'Dois' },
  ],
};

const seqQ: SequenceQuestion = {
  id: 'q-seq',
  kind: 'sequence',
  text: 'Ordene:',
  items: [
    { id: 's1', text: 'Primeiro' },
    { id: 's2', text: 'Segundo' },
  ],
};

const clsQ: ClassifyQuestion = {
  id: 'q-cls',
  kind: 'classify',
  text: 'Classifique:',
  buckets: [
    { id: 'b1', label: 'Teologal' },
    { id: 'b2', label: 'Cardeal' },
  ],
  cards: [
    { id: 'c1', text: 'Esperança', bucket_id: 'b1' },
    { id: 'c2', text: 'Justiça', bucket_id: 'b2' },
  ],
};

describe('domain/quiz questionTypes & QuizEntity & QuizAttemptEntity', () => {
  it('validates and scores FillBlank, Matching, Sequence, and Classify questions', () => {
    expect(FillBlankEntity.placeholderCount('A {{x,y}} e __.')).toBe(2);
    expect(
      FillBlankEntity.deriveBlanks('A {{x,y}} e __.', [{ accepted: ['x'] }, { accepted: ['z'] }]),
    ).toEqual([{ accepted: ['x', 'y'] }, { accepted: ['z'] }]);
    expect(FillBlankEntity.validate(fbQ)).toEqual([]);
    expect(
      FillBlankEntity.validate({ ...fbQ, template: 'Sem lacuna', blanks: [] }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(FillBlankEntity.score(fbQ, ['Caridade', 'errado'])).toBe(0.5);
    expect(FillBlankEntity.score(fbQ, undefined)).toBe(0);

    expect(MatchingEntity.validate(matchQ)).toEqual([]);
    expect(
      MatchingEntity.validate({
        ...matchQ,
        pairs: [
          { id: 'p1', left: '', right: '' },
          { id: 'p1', left: 'a', right: 'b' },
        ],
      }),
    ).toHaveLength(3);
    expect(MatchingEntity.score(matchQ, { p1: 'p1', p2: 'wrong' })).toBe(0.5);
    expect(MatchingEntity.score(matchQ, undefined)).toBe(0);

    expect(SequenceEntity.validate(seqQ)).toEqual([]);
    expect(
      SequenceEntity.validate({
        ...seqQ,
        items: [
          { id: 's1', text: '' },
          { id: 's1', text: 'Dois' },
        ],
      }),
    ).toHaveLength(2);
    expect(SequenceEntity.validate({ ...seqQ, items: [] })).toEqual([
      'Sequência requer ao menos 2 itens.',
    ]);
    expect(SequenceEntity.score({ ...seqQ, items: [] }, [])).toBe(0);
    expect(SequenceEntity.score(seqQ, ['s1', 's1'])).toBe(0.5);
    expect(SequenceEntity.score(seqQ, undefined)).toBe(0);

    expect(ClassifyEntity.validate(clsQ)).toEqual([]);
    expect(
      ClassifyEntity.validate({
        ...clsQ,
        buckets: [],
        cards: [],
      }),
    ).toEqual(['Requer ao menos 2 categorias.', 'Requer ao menos 2 cards.']);
    expect(
      ClassifyEntity.validate({
        ...clsQ,
        buckets: [{ id: 'b1', label: '' }],
        cards: [{ id: 'c1', text: '', bucket_id: 'invalid' }],
      }).length,
    ).toBeGreaterThanOrEqual(4);
    expect(ClassifyEntity.score({ ...clsQ, cards: [] }, {})).toBe(0);
    expect(ClassifyEntity.score(clsQ, { c1: 'b1', c2: 'b1' })).toBe(0.5);
    expect(ClassifyEntity.score(clsQ, undefined)).toBe(0);
  });

  it('validates complete quizzes, shuffles attempts, finds correct options, and scores mixed attempts', () => {
    const quiz: Quiz = {
      id: 'qz1',
      lesson_id: 'l1',
      title: 'Quiz Geral',
      passing_score: 70,
      questions: [mcQ, fbQ, matchQ, seqQ, clsQ],
      created_at: '2026-01-01T00:00:00.000Z',
      created_by: 'u1',
    };

    expect(QuizEntity.validate(quiz)).toEqual({ valid: true, errors: [] });
    expect(
      QuizEntity.validate({
        title: 'No',
        passing_score: 120,
        questions: [
          {
            id: 'bad',
            kind: 'multiple_choice',
            text: '',
            options: [{ id: '1', text: '', is_correct: false }],
          },
        ],
      }).valid,
    ).toBe(false);

    const shuffled = QuizEntity.shuffleForAttempt(quiz);
    expect(shuffled.questions).toHaveLength(5);
    expect(shuffled.order.sort()).toEqual(quiz.questions.map((q) => q.id).sort());
    expect(QuizEntity.correctOption(mcQ)?.id).toBe('o1');

    const fullScore = QuizAttemptEntity.score(quiz, {
      'q-mc': 'o1',
      'q-fb': ['amor', 'PAZ'],
      'q-match': { p1: 'p1', p2: 'p2' },
      'q-seq': ['s1', 's2'],
      'q-cls': { c1: 'b1', c2: 'b2' },
    });
    expect(fullScore.score).toBe(100);
    expect(fullScore.earnedPoints).toBe(5);
    expect(fullScore.passed).toBe(true);
    expect(fullScore.detail.every((d) => d.isCorrect)).toBe(true);

    const partial = QuizAttemptEntity.score(quiz, { 'q-mc': 'o1', 'q-fb': ['amor', 'errado'] });
    expect(partial.score).toBe(30);
    expect(partial.passed).toBe(false);

    const attempt = QuizAttemptEntity.fromScore(
      {
        user_id: 'u1',
        quiz_id: 'qz1',
        lesson_id: 'l1',
        answers: {},
        question_order: shuffled.order,
      },
      partial,
    );
    expect(attempt.score).toBe(30);
    expect(attempt.passed).toBe(false);
    expect(typeof attempt.attempted_at).toBe('string');
  });
});
