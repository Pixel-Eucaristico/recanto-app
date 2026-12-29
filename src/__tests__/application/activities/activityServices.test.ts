import { QuizService } from '@/application/quiz/QuizService.core';
import { FlashcardService } from '@/application/flashcards/FlashcardService.core';
import { CrosswordService } from '@/application/crossword/CrosswordService.core';
import { WordSearchService } from '@/application/word-search/WordSearchService.core';
import { CaseStudyService } from '@/application/case-studies/CaseStudyService.core';
import { MindMapService } from '@/application/mind-maps/MindMapService.core';
import type { IQuizRepository } from '@/infrastructure/quiz/QuizRepository';
import type { IAttemptRepository } from '@/infrastructure/quiz/AttemptRepository';
import type { IFlashcardDeckRepository } from '@/infrastructure/flashcards/FlashcardDeckRepository';
import type { IFlashcardReviewRepository } from '@/infrastructure/flashcards/FlashcardReviewRepository';
import type {
  ICrosswordRepository,
  ICrosswordResultRepository,
} from '@/infrastructure/crossword/CrosswordRepository';
import type {
  IWordSearchRepository,
  IWordSearchResultRepository,
} from '@/infrastructure/word-search/WordSearchRepository';
import type { ICaseStudyRepository } from '@/infrastructure/case-studies/CaseStudyRepository';
import type { ICaseRunRepository } from '@/infrastructure/case-studies/CaseRunRepository';
import type { IMindMapTemplateRepository } from '@/infrastructure/mind-maps/MindMapTemplateRepository';
import type { IStudentMindMapRepository } from '@/infrastructure/mind-maps/StudentMindMapRepository';
import type { Quiz, QuizAttempt } from '@/domain/quiz/types';
import type { FlashcardDeck, FlashcardReview } from '@/domain/flashcards/types';
import type { CrosswordPuzzle, CrosswordResult } from '@/domain/crossword/types';
import type { WordSearchPuzzle, WordSearchResult } from '@/domain/word-search/types';
import type { CaseRun, CaseStudy } from '@/domain/case-studies/types';
import type { MindMapTemplate, StudentMindMap } from '@/domain/mind-maps/types';
import type { RecordVersionInput } from '@/application/content-versions/ContentVersionService.core';

describe('application/quiz/QuizService', () => {
  function setup() {
    const quizzes: Quiz[] = [];
    const attempts: QuizAttempt[] = [];
    let seq = 1;
    const quizRepo: IQuizRepository = {
      async findByLesson(lessonId) {
        return quizzes.find((q) => q.lesson_id === lessonId) ?? null;
      },
      async findById(id) {
        return quizzes.find((q) => q.id === id) ?? null;
      },
      async create(data) {
        const q = { id: `qz-${seq++}`, ...data };
        quizzes.push(q);
        return q;
      },
      async update(id, data) {
        const idx = quizzes.findIndex((q) => q.id === id);
        if (idx < 0) return null;
        quizzes[idx] = { ...quizzes[idx], ...data };
        return quizzes[idx];
      },
      async remove(id) {
        const idx = quizzes.findIndex((q) => q.id === id);
        if (idx >= 0) quizzes.splice(idx, 1);
      },
    };
    const attemptRepo: IAttemptRepository = {
      async findById(id) {
        return attempts.find((a) => a.id === id) ?? null;
      },
      async findByUserAndQuiz(userId, quizId) {
        return attempts.filter((a) => a.user_id === userId && a.quiz_id === quizId);
      },
      async findByUser(userId) {
        return attempts.filter((a) => a.user_id === userId);
      },
      async findLatestPassed(userId, quizId) {
        return (
          attempts.find((a) => a.user_id === userId && a.quiz_id === quizId && a.passed) ?? null
        );
      },
      async create(data) {
        const a = { id: `att-${seq++}`, ...data };
        attempts.push(a);
        return a;
      },
    };
    return { svc: new QuizService(quizRepo, attemptRepo), quizzes, attempts };
  }

  const validQuizInput: Omit<Quiz, 'id'> = {
    lesson_id: 'l1',
    title: 'Quiz Doutrina',
    passing_score: 70,
    questions: [
      {
        id: 'q1',
        kind: 'multiple_choice',
        text: 'Pergunta 1?',
        options: [
          { id: 'o1', text: 'Certa', is_correct: true },
          { id: 'o2', text: 'Errada', is_correct: false },
        ],
      },
    ],
    created_at: '2026-01-01T00:00:00.000Z',
    created_by: 'u1',
  };

  it('saves, shuffles, submits first attempt and retakes, checks pass state, and deletes', async () => {
    const { svc, quizzes } = setup();

    await expect(svc.save({ ...validQuizInput, title: 'x', questions: [] })).rejects.toThrow();
    await expect(svc.save({ ...validQuizInput, id: 'missing' })).rejects.toThrow(
      'Falha ao atualizar quiz',
    );

    const created = await svc.save(validQuizInput);
    const updated = await svc.save({ ...created, title: 'Quiz Atualizado' });
    expect(updated.title).toBe('Quiz Atualizado');
    expect((await svc.getById(created.id))?.title).toBe('Quiz Atualizado');

    expect(await svc.getShuffledForLesson('missing')).toBeNull();
    expect(await svc.getShuffled('missing')).toBeNull();
    expect((await svc.getShuffledForLesson('l1'))?.questions).toHaveLength(1);
    expect((await svc.getShuffled(created.id))?.questions).toHaveLength(1);

    await expect(
      svc.submit({ userId: 'u1', quizId: 'missing', answers: {}, questionOrder: [] }),
    ).rejects.toThrow('Quiz não encontrado');

    expect(await svc.hasAttempted('u1', created.id)).toBe(false);
    expect(await svc.getLatestResult('u1', created.id)).toBeNull();

    const first = await svc.submit({
      userId: 'u1',
      quizId: created.id,
      answers: { q1: 'o1' },
      questionOrder: ['q1'],
    });
    expect(first.persisted).toBe(true);
    expect(first.scoreDetail.passed).toBe(true);

    const retake = await svc.submit({
      userId: 'u1',
      quizId: created.id,
      answers: { q1: 'o2' },
      questionOrder: ['q1'],
    });
    expect(retake.persisted).toBe(false);
    expect(retake.attempt.id).toBe(first.attempt.id);

    expect(await svc.hasAttempted('u1', created.id)).toBe(true);
    expect(await svc.hasPassed('u1', created.id)).toBe(true);
    expect(await svc.listUserAttempts('u1', created.id)).toHaveLength(1);
    expect((await svc.getLatestResult('u1', created.id))?.scoreDetail.score).toBe(100);

    // If quiz deleted after attempt, getLatestResult returns null
    await svc.remove(created.id);
    expect(quizzes).toHaveLength(0);
    expect(await svc.getLatestResult('u1', created.id)).toBeNull();
  });
});

describe('application/flashcards/FlashcardService', () => {
  it('handles deck CRUD, first-time persisted review, retake recalculation, and deletion', async () => {
    const decks: FlashcardDeck[] = [];
    const reviews: FlashcardReview[] = [];
    let seq = 1;
    const deckRepo: IFlashcardDeckRepository = {
      async findByLesson(lessonId) {
        return decks.find((d) => d.lesson_id === lessonId) ?? null;
      },
      async findById(id) {
        return decks.find((d) => d.id === id) ?? null;
      },
      async create(data) {
        const d = { id: `dk-${seq++}`, ...data };
        decks.push(d);
        return d;
      },
      async update(id, data) {
        const idx = decks.findIndex((d) => d.id === id);
        if (idx < 0) return null;
        decks[idx] = { ...decks[idx], ...data };
        return decks[idx];
      },
      async remove(id) {
        const idx = decks.findIndex((d) => d.id === id);
        if (idx >= 0) decks.splice(idx, 1);
      },
    };
    const reviewRepo: IFlashcardReviewRepository = {
      async findById(id) {
        return reviews.find((r) => r.id === id) ?? null;
      },
      async findByUserAndDeck(userId, deckId) {
        return reviews.filter((r) => r.user_id === userId && r.deck_id === deckId);
      },
      async create(data) {
        const r = { id: `rv-${seq++}`, ...data };
        reviews.push(r);
        return r;
      },
    };
    const svc = new FlashcardService(deckRepo, reviewRepo);

    await expect(
      svc.save({
        lesson_id: 'l1',
        title: 'No',
        cards: [],
        created_at: '2026-01-01',
        created_by: 'u1',
      }),
    ).rejects.toThrow();
    await expect(
      svc.save({
        id: 'missing',
        lesson_id: 'l1',
        title: 'Deck Válido',
        cards: [{ id: 'c1', front: 'Q', back: 'A' }],
        created_at: '2026-01-01',
        created_by: 'u1',
      }),
    ).rejects.toThrow('Falha ao atualizar deck');

    const deck = await svc.save({
      lesson_id: 'l1',
      title: 'Deck Espiritual',
      cards: [
        { id: 'c1', front: 'Q1', back: 'A1' },
        { id: 'c2', front: 'Q2', back: 'A2' },
      ],
      created_at: '2026-01-01T00:00:00.000Z',
      created_by: 'u1',
    });
    expect((await svc.getDeckByLesson('l1'))?.id).toBe(deck.id);
    expect((await svc.getDeck(deck.id))?.id).toBe(deck.id);

    const deckUpd = await svc.save({ ...deck, title: 'Deck Editado' });
    expect(deckUpd.title).toBe('Deck Editado');

    await expect(
      svc.submitReview({ userId: 'u1', deckId: 'missing', answers: {} }),
    ).rejects.toThrow('Deck não encontrado');
    expect(await svc.getLatestResult('u1', deck.id)).toBeNull();
    expect(await svc.hasReviewed('u1', deck.id)).toBe(false);

    const first = await svc.submitReview({
      userId: 'u1',
      deckId: deck.id,
      answers: { c1: 'correct', c2: 'wrong' },
    });
    expect(first.persisted).toBe(true);
    expect(first.score).toBe(50);
    expect(await svc.hasReviewed('u1', deck.id)).toBe(true);
    expect(await svc.getLatestResult('u1', deck.id)).toEqual({
      correct: 1,
      total: 2,
      score: 50,
    });

    const retake = await svc.submitReview({
      userId: 'u1',
      deckId: deck.id,
      answers: { c1: 'correct', c2: 'correct' },
    });
    expect(retake.persisted).toBe(false);
    expect(retake.score).toBe(100);

    await svc.remove(deck.id);
    expect(await svc.getLatestResult('u1', deck.id)).toBeNull();
  });
});

describe('application/crossword/CrosswordService & word-search/WordSearchService', () => {
  it('validates, generates, saves, and scores crosswords cleanly', async () => {
    const puzzles: CrosswordPuzzle[] = [];
    const results: CrosswordResult[] = [];
    let seq = 1;
    const pRepo: ICrosswordRepository = {
      async findByLesson(lessonId) {
        return puzzles.find((p) => p.lesson_id === lessonId) ?? null;
      },
      async findById(id) {
        return puzzles.find((p) => p.id === id) ?? null;
      },
      async create(data) {
        const p = { id: `cw-${seq++}`, ...data };
        puzzles.push(p);
        return p;
      },
      async update(id, data) {
        const idx = puzzles.findIndex((p) => p.id === id);
        if (idx < 0) return null;
        puzzles[idx] = { ...puzzles[idx], ...data };
        return puzzles[idx];
      },
      async remove(id) {
        const idx = puzzles.findIndex((p) => p.id === id);
        if (idx >= 0) puzzles.splice(idx, 1);
      },
    };
    const rRepo: ICrosswordResultRepository = {
      async findByUserAndPuzzle(userId, puzzleId) {
        return results.filter((r) => r.user_id === userId && r.puzzle_id === puzzleId);
      },
      async create(data) {
        const r = { id: `cwr-${seq++}`, ...data };
        results.push(r);
        return r;
      },
    };
    const svc = new CrosswordService(pRepo, rRepo);

    const clues = [
      { answer: 'AMOR', clue: 'Virtude maior' },
      { answer: 'ROMA', clue: 'Sede' },
    ];
    await expect(
      svc.save({ lesson_id: 'l1', title: 'Ab', clues, created_by: 'u1' }),
    ).rejects.toThrow();
    await expect(
      svc.save({ lesson_id: 'l1', title: 'Cruzada', clues: [clues[0]], created_by: 'u1' }),
    ).rejects.toThrow();
    await expect(
      svc.save({ id: 'missing', lesson_id: 'l1', title: 'Cruzada', clues, created_by: 'u1' }),
    ).rejects.toThrow('Falha ao atualizar');

    const puzzle = await svc.save({
      lesson_id: 'l1',
      title: 'Cruzadinha 1',
      description: ' Desc ',
      clues,
      created_by: 'u1',
    });
    expect((await svc.getByLesson('l1'))?.id).toBe(puzzle.id);
    expect((await svc.getById(puzzle.id))?.id).toBe(puzzle.id);
    await svc.save({
      id: puzzle.id,
      lesson_id: 'l1',
      title: 'Cruzadinha 2',
      clues,
      created_by: 'u1',
    });

    await expect(
      svc.submitResult({ userId: 'u1', puzzleId: 'missing', correctEntries: [], totalEntries: 0 }),
    ).rejects.toThrow('Crossword não encontrado');
    expect(await svc.getLatestResult('u1', puzzle.id)).toBeNull();

    const first = await svc.submitResult({
      userId: 'u1',
      puzzleId: puzzle.id,
      correctEntries: [0],
      totalEntries: puzzle.entries.length,
    });
    expect(first.persisted).toBe(true);

    const retake = await svc.submitResult({
      userId: 'u1',
      puzzleId: puzzle.id,
      correctEntries: [0, 1],
      totalEntries: puzzle.entries.length,
    });
    expect(retake.persisted).toBe(false);
    expect((await svc.getLatestResult('u1', puzzle.id))?.correct).toBe(1);

    await svc.remove(puzzle.id);
    expect(await svc.getLatestResult('u1', puzzle.id)).toBeNull();
  });

  it('validates, generates, saves, and scores word searches cleanly', async () => {
    const puzzles: WordSearchPuzzle[] = [];
    const results: WordSearchResult[] = [];
    let seq = 1;
    const pRepo: IWordSearchRepository = {
      async findByLesson(lessonId) {
        return puzzles.find((p) => p.lesson_id === lessonId) ?? null;
      },
      async findById(id) {
        return puzzles.find((p) => p.id === id) ?? null;
      },
      async create(data) {
        const p = { id: `ws-${seq++}`, ...data };
        puzzles.push(p);
        return p;
      },
      async update(id, data) {
        const idx = puzzles.findIndex((p) => p.id === id);
        if (idx < 0) return null;
        puzzles[idx] = { ...puzzles[idx], ...data };
        return puzzles[idx];
      },
      async remove(id) {
        const idx = puzzles.findIndex((p) => p.id === id);
        if (idx >= 0) puzzles.splice(idx, 1);
      },
    };
    const rRepo: IWordSearchResultRepository = {
      async findByUserAndPuzzle(userId, puzzleId) {
        return results.filter((r) => r.user_id === userId && r.puzzle_id === puzzleId);
      },
      async create(data) {
        const r = { id: `wsr-${seq++}`, ...data };
        results.push(r);
        return r;
      },
    };
    const svc = new WordSearchService(pRepo, rRepo);

    await expect(
      svc.save({
        lesson_id: 'l1',
        title: 'No',
        words: ['FE', 'AMOR'],
        size: 10,
        created_at: '2026-01-01',
        created_by: 'u1',
      }),
    ).rejects.toThrow();
    await expect(
      svc.save({
        lesson_id: 'l1',
        title: 'Busca',
        words: ['FE'],
        size: 10,
        created_at: '2026-01-01',
        created_by: 'u1',
      }),
    ).rejects.toThrow();
    await expect(
      svc.save({
        lesson_id: 'l1',
        title: 'Busca',
        words: ['FE', 'AMOR'],
        size: 5,
        created_at: '2026-01-01',
        created_by: 'u1',
      }),
    ).rejects.toThrow();
    await expect(
      svc.save({
        id: 'missing',
        lesson_id: 'l1',
        title: 'Busca Válida',
        words: ['FE', 'AMOR'],
        size: 10,
        created_at: '2026-01-01',
        created_by: 'u1',
      }),
    ).rejects.toThrow('Falha ao atualizar');

    const puzzle = await svc.save({
      lesson_id: 'l1',
      title: 'Caça Virtudes',
      words: ['AMOR', 'ESPERANCA'],
      size: 12,
      created_at: '2026-01-01T00:00:00.000Z',
      created_by: 'u1',
    });
    expect((await svc.getByLesson('l1'))?.id).toBe(puzzle.id);
    expect((await svc.getById(puzzle.id))?.id).toBe(puzzle.id);
    await svc.save({ ...puzzle, title: 'Caça Editada' });

    await expect(
      svc.submitResult({ userId: 'u1', puzzleId: 'missing', found: [] }),
    ).rejects.toThrow('Caça-palavras não encontrado');
    expect(await svc.hasCompleted('u1', puzzle.id)).toBe(false);
    expect(await svc.getLatestResult('u1', puzzle.id)).toBeNull();

    const first = await svc.submitResult({ userId: 'u1', puzzleId: puzzle.id, found: ['AMOR'] });
    expect(first.persisted).toBe(true);
    expect(first.result.score).toBe(50);

    const retake = await svc.submitResult({
      userId: 'u1',
      puzzleId: puzzle.id,
      found: ['AMOR', 'ESPERANCA'],
    });
    expect(retake.persisted).toBe(false);
    expect(await svc.hasCompleted('u1', puzzle.id)).toBe(true);
    expect(await svc.getLatestResult('u1', puzzle.id)).toEqual({ found: ['AMOR'], score: 50 });

    await svc.remove(puzzle.id);
    expect(await svc.getById(puzzle.id)).toBeNull();
  });
});

describe('application/case-studies/CaseStudyService & mind-maps/MindMapService', () => {
  it('saves, runs once, checks retakes, and deletes case studies', async () => {
    const studies: CaseStudy[] = [];
    const runs: CaseRun[] = [];
    let seq = 1;
    const caseRepo: ICaseStudyRepository = {
      async findByLesson(lessonId) {
        return studies.find((c) => c.lesson_id === lessonId) ?? null;
      },
      async findById(id) {
        return studies.find((c) => c.id === id) ?? null;
      },
      async create(data) {
        const c = { id: `cs-${seq++}`, ...data };
        studies.push(c);
        return c;
      },
      async update(id, data) {
        const idx = studies.findIndex((c) => c.id === id);
        if (idx < 0) return null;
        studies[idx] = { ...studies[idx], ...data };
        return studies[idx];
      },
      async remove(id) {
        const idx = studies.findIndex((c) => c.id === id);
        if (idx >= 0) studies.splice(idx, 1);
      },
    };
    const runRepo: ICaseRunRepository = {
      async findById(id) {
        return runs.find((r) => r.id === id) ?? null;
      },
      async findByUserAndCase(userId, caseId) {
        return runs.filter((r) => r.user_id === userId && r.case_id === caseId);
      },
      async create(data) {
        const r = { id: `run-${seq++}`, ...data };
        runs.push(r);
        return r;
      },
    };
    const svc = new CaseStudyService(caseRepo, runRepo);

    const validCase: Omit<CaseStudy, 'id'> = {
      lesson_id: 'l1',
      title: 'Decisão Pastoral',
      start_node_id: 'n1',
      nodes: {
        n1: {
          id: 'n1',
          text: 'Situação inicial',
          choices: [{ id: 'c1', label: 'Acolher', next_node_id: 'n2' }],
        },
        n2: { id: 'n2', text: 'Fim', is_end: true, choices: [] },
      },
      created_at: '2026-01-01T00:00:00.000Z',
      created_by: 'u1',
    };

    await expect(svc.save({ ...validCase, title: 'No' })).rejects.toThrow();
    await expect(svc.save({ ...validCase, id: 'missing' })).rejects.toThrow(
      'Falha ao atualizar caso',
    );

    const cs = await svc.save(validCase);
    await svc.save({ ...cs, title: 'Caso Atualizado' });
    expect((await svc.getByLesson('l1'))?.title).toBe('Caso Atualizado');
    expect((await svc.getById(cs.id))?.id).toBe(cs.id);

    await expect(
      svc.submitRun({ userId: 'u1', caseId: 'missing', path: [], endedAtNodeId: 'n2' }),
    ).rejects.toThrow('Caso não encontrado');
    expect(await svc.hasRun('u1', cs.id)).toBe(false);

    const first = await svc.submitRun({
      userId: 'u1',
      caseId: cs.id,
      path: [{ node_id: 'n1', choice_id: 'c1' }],
      endedAtNodeId: 'n2',
    });
    expect(first.persisted).toBe(true);
    expect(await svc.hasRun('u1', cs.id)).toBe(true);

    const retake = await svc.submitRun({
      userId: 'u1',
      caseId: cs.id,
      path: [],
      endedAtNodeId: 'n2',
    });
    expect(retake.persisted).toBe(false);

    await svc.remove(cs.id);
    expect(await svc.getById(cs.id)).toBeNull();
  });

  it('manages mind map templates, student cloning, and content version snapshots on overwrite', async () => {
    const templates: MindMapTemplate[] = [];
    const studentMaps: StudentMindMap[] = [];
    const recordedVersions: RecordVersionInput[] = [];
    let seq = 1;

    const tplRepo: IMindMapTemplateRepository = {
      async findByLesson(lessonId) {
        return templates.find((t) => t.lesson_id === lessonId) ?? null;
      },
      async findById(id) {
        return templates.find((t) => t.id === id) ?? null;
      },
      async create(data) {
        const t = { id: `tpl-${seq++}`, ...data };
        templates.push(t);
        return t;
      },
      async update(id, data) {
        const idx = templates.findIndex((t) => t.id === id);
        if (idx < 0) return null;
        templates[idx] = { ...templates[idx], ...data };
        return templates[idx];
      },
      async remove(id) {
        const idx = templates.findIndex((t) => t.id === id);
        if (idx >= 0) templates.splice(idx, 1);
      },
    };
    const stuRepo: IStudentMindMapRepository = {
      async findByUserAndTemplate(userId, templateId) {
        return (
          studentMaps.find((s) => s.user_id === userId && s.template_id === templateId) ?? null
        );
      },
      async upsert(data) {
        const idx = studentMaps.findIndex(
          (s) => s.user_id === data.user_id && s.template_id === data.template_id,
        );
        if (idx >= 0) {
          studentMaps[idx] = { ...studentMaps[idx], ...data };
          return studentMaps[idx];
        }
        const created: StudentMindMap = { id: `smm-${seq++}`, ...data };
        studentMaps.push(created);
        return created;
      },
    };

    const svc = new MindMapService(tplRepo, stuRepo, {
      async record(input) {
        recordedVersions.push(input);
      },
    });

    await expect(
      svc.saveTemplate({
        lesson_id: 'l1',
        title: 'No',
        nodes: {},
        edges: {},
        positions: {},
        created_at: '2026-01-01',
        created_by: 'u1',
      }),
    ).rejects.toThrow();

    const validTpl: Omit<MindMapTemplate, 'id'> = {
      lesson_id: 'l1',
      title: 'Mapa Vocacional',
      nodes: { r: { id: 'r', label: 'Centro', is_root: true } },
      edges: {},
      positions: { r: { x: 0, y: 0 } },
      created_at: '2026-01-01T00:00:00.000Z',
      created_by: 'u1',
    };
    await expect(svc.saveTemplate({ ...validTpl, id: 'missing' })).rejects.toThrow(
      'Falha ao atualizar template',
    );

    const tpl = await svc.saveTemplate(validTpl);
    await svc.saveTemplate({ ...tpl, title: 'Mapa Editado' });
    expect((await svc.getTemplateByLesson('l1'))?.title).toBe('Mapa Editado');
    expect((await svc.getTemplate(tpl.id))?.id).toBe(tpl.id);

    const cloned = await svc.loadForStudent('u1', tpl);
    expect(cloned.nodes.r.label).toBe('Centro');

    await svc.saveStudent('u1', tpl, {
      nodes: { ...tpl.nodes, n2: { id: 'n2', label: 'Filho 1' } },
      edges: {},
      positions: tpl.positions,
    });
    expect(recordedVersions).toHaveLength(0);

    await svc.saveStudent('u1', tpl, {
      nodes: { ...tpl.nodes, n2: { id: 'n2', label: 'Filho Atualizado' } },
      edges: {},
      positions: tpl.positions,
    });
    expect(recordedVersions).toHaveLength(1);
    expect(recordedVersions[0].plugin_kind).toBe('mind_map');

    const loaded = await svc.loadForStudent('u1', tpl);
    expect(loaded.nodes.n2.label).toBe('Filho Atualizado');
  });
});
