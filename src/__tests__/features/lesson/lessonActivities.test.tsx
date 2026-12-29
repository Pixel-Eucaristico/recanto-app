import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CrosswordGrid } from '@/features/lesson/activities/crossword/components/CrosswordGrid';
import { WordSearchGrid } from '@/features/lesson/activities/word-search/components/WordSearchGrid';
import { QuizPlayer } from '@/features/lesson/activities/quiz/components/QuizPlayer';
import { QuizResult } from '@/features/lesson/activities/quiz/components/QuizResult';
import { PracticalActivity } from '@/features/lesson/activities/quiz/components/PracticalActivity';
import {
  blankOption,
  KIND_LABELS,
  newQuestion,
} from '@/features/lesson/activities/quiz/components/QuizBuilder/utils/quizBuilderUtils';
import {
  emptyAnswer,
  kindLabel,
} from '@/features/lesson/activities/quiz/components/QuizPlayer/utils/quizPlayerUtils';
import { FlashcardDeckPlayer } from '@/features/lesson/activities/flashcards/components/FlashcardDeckPlayer';
import { CaseStudyPlayer } from '@/features/lesson/activities/case-studies/components/CaseStudyPlayer';
import { CaseStudySummary } from '@/features/lesson/activities/case-studies/components/CaseStudySummary';
import { MindMapCanvas } from '@/features/lesson/activities/mind-maps/components/MindMapCanvas';
import { WordSearchBuilder } from '@/features/lesson/activities/word-search/components/WordSearchBuilder';
import type { CrosswordPuzzle } from '@/domain/crossword/types';
import type { WordSearchPuzzle } from '@/domain/word-search/types';
import type { ShuffledQuiz } from '@/domain/quiz/types';
import type { FlashcardDeck } from '@/domain/flashcards/types';
import type { CaseStudy } from '@/domain/case-studies/types';

describe('Lesson Activities Interactive UI & Builders', () => {
  it('CrosswordGrid navega células, preenche palavras e submete/reinicia', () => {
    const puzzle: CrosswordPuzzle = {
      id: 'cw-1',
      lesson_id: 'l-1',
      title: 'Virtudes',
      description: 'Complete com virtudes',
      size: 4,
      grid: ['FE  ', '    ', '    ', '    '],
      entries: [
        { number: 1, direction: 'across', row: 0, col: 0, clue: 'Primeira virtude', answer: 'FE' },
      ],
      created_by: 'u1',
      created_at: '2025-01-01T00:00:00Z',
    };
    const submitted: number[][] = [];
    const { rerender } = render(
      <CrosswordGrid puzzle={puzzle} onSubmit={(entries) => submitted.push(entries)} />,
    );

    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(2);
    fireEvent.focus(inputs[0]);
    fireEvent.keyDown(inputs[0], { key: 'f' });
    fireEvent.keyDown(inputs[1], { key: 'e' });

    fireEvent.click(screen.getByRole('button', { name: /Finalizar/i }));
    expect(submitted[0]).toEqual([1]);

    let restarted = false;
    rerender(
      <CrosswordGrid
        puzzle={puzzle}
        onSubmit={() => {}}
        onRestart={() => {
          restarted = true;
        }}
        result={{ persisted: true, score: 100, correct: 1, total: 1 }}
      />,
    );
    expect(screen.getByText('Completou!')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Jogar de novo/i }));
    expect(restarted).toBe(true);
  });

  it('WordSearchGrid seleciona palavra e exibe tela de resultado', () => {
    const puzzle: WordSearchPuzzle = {
      id: 'ws-1',
      lesson_id: 'l-1',
      title: 'Caça-Amor',
      size: 4,
      words: ['AMOR'],
      clues: ['Maior virtude'],
      grid: ['AMOR', 'BCDE', 'FGHI', 'JKLM'],
      placements: [
        {
          word: 'AMOR',
          row: 0,
          col: 0,
          direction: 'horizontal',
        },
      ],
      created_by: 'u1',
      created_at: '2025-01-01T00:00:00Z',
    };

    const foundWords: string[] = [];
    let submitCount = 0;
    const { rerender } = render(
      <WordSearchGrid
        puzzle={puzzle}
        found={[]}
        onFound={(w) => foundWords.push(w)}
        onSubmit={() => {
          submitCount += 1;
        }}
      />,
    );

    const aCell = document.querySelector('[data-row="0"][data-col="0"]')!;
    const rCell = document.querySelector('[data-row="0"][data-col="3"]')!;
    fireEvent.mouseDown(aCell);
    fireEvent.mouseEnter(rCell);
    fireEvent.mouseUp(rCell);
    expect(foundWords).toEqual(['AMOR']);

    rerender(
      <WordSearchGrid
        puzzle={puzzle}
        found={['AMOR']}
        onFound={(w) => foundWords.push(w)}
        onSubmit={() => {
          submitCount += 1;
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Finalizar/i }));
    expect(submitCount).toBe(1);

    let restarted = false;
    rerender(
      <WordSearchGrid
        puzzle={puzzle}
        found={['AMOR']}
        onFound={() => {}}
        onSubmit={() => {}}
        onRestart={() => {
          restarted = true;
        }}
        result={{ persisted: true, score: 100 }}
      />,
    );
    expect(screen.getByText('Parabéns!')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Jogar de novo/i }));
    expect(restarted).toBe(true);
  });

  it('QuizPlayer, QuizResult, PracticalActivity e quiz utils funcionam', async () => {
    expect(KIND_LABELS.multiple_choice).toBe('Múltipla escolha');
    expect(blankOption().is_correct).toBe(false);
    (
      ['multiple_choice', 'true_false', 'fill_blank', 'matching', 'sequence', 'classify'] as const
    ).forEach((k) => {
      const q = newQuestion(k);
      expect(q.kind).toBe(k);
      expect(emptyAnswer(q)).toBeDefined();
      expect(kindLabel(k)).toBeTruthy();
    });

    const shuffled: ShuffledQuiz = {
      quiz: {
        id: 'qz-1',
        lesson_id: 'l-1',
        title: 'Quiz Doutrinal',
        description: 'Teste seus conhecimentos',
        passing_score: 70,
        questions: [],
        created_by: 'u1',
        created_at: '2025-01-01T00:00:00Z',
      },
      order: ['q1'],
      questions: [
        {
          id: 'q1',
          kind: 'multiple_choice',
          text: 'Qual a maior das virtudes?',
          explanation: '1Cor 13,13',
          options: [
            { id: 'o1', text: 'Caridade', is_correct: true },
            { id: 'o2', text: 'Indiferença', is_correct: false },
          ],
        },
      ],
    };

    const submissions: unknown[] = [];
    render(
      <div>
        <QuizPlayer
          shuffled={shuffled}
          submitting={false}
          onSubmit={async (ans) => submissions.push(ans)}
        />
        <QuizResult
          shuffled={shuffled}
          persisted
          onRestart={() => submissions.push('restart')}
          result={{
            score: 100,
            earnedPoints: 1,
            totalPoints: 1,
            passed: true,
            detail: [
              {
                questionId: 'q1',
                kind: 'multiple_choice',
                isCorrect: true,
                fraction: 1,
                selectedAnswer: 'o1',
              },
            ],
          }}
        />
        <PracticalActivity
          prompt="Pratique uma obra de misericórdia."
          minChars={5}
          onSubmit={async (c) => submissions.push(c)}
        />
      </div>,
    );

    fireEvent.click(screen.getAllByText('Caridade')[0]);
    fireEvent.click(screen.getByRole('button', { name: /Verificar resposta/i }));
    expect(screen.getByText('Correto!')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver resultado/i }));
    await waitFor(() => expect(submissions).toHaveLength(1));

    expect(screen.getByText('Aprovado!')).toBeInTheDocument();

    const textarea = screen.getByPlaceholderText(/Descreva sua prática/i);
    fireEvent.change(textarea, { target: { value: 'Visitei um enfermo hoje.' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar atividade/i }));
    await waitFor(() => expect(submissions).toContain('Visitei um enfermo hoje.'));
  });

  it('FlashcardDeckPlayer, CaseStudyPlayer, CaseStudySummary, MindMapCanvas e WordSearchBuilder funcionam', async () => {
    const deck: FlashcardDeck = {
      id: 'fc-1',
      lesson_id: 'l-1',
      title: 'Dons',
      cards: [{ id: 'c1', front: 'Temor de Deus', back: 'Reverência filial' }],
      created_by: 'u1',
      created_at: '2025-01-01T00:00:00Z',
    };

    const cs: CaseStudy = {
      id: 'cs-1',
      lesson_id: 'l-1',
      title: 'Acolhimento',
      start_node_id: 'n1',
      nodes: {
        n1: {
          id: 'n1',
          text: 'Alguém chega aflito.',
          choices: [{ id: 'ch1', label: 'Ouvir com paciência', next_node_id: 'n2' }],
        },
        n2: { id: 'n2', text: 'Paz restaurada.', is_end: true, feedback: 'Ótima escolha!' },
      },
      created_by: 'u1',
      created_at: '2025-01-01T00:00:00Z',
    };

    const calls: string[] = [];
    render(
      <div>
        <FlashcardDeckPlayer
          deck={deck}
          submitting={false}
          result={null}
          onSubmit={async () => calls.push('fc-submit')}
          onRestart={() => calls.push('fc-restart')}
        />
        <CaseStudyPlayer
          caseStudy={cs}
          currentNode={cs.nodes.n1}
          isEnd={false}
          submitting={false}
          onChoose={(id) => calls.push(`choose:${id}`)}
          onFinish={() => calls.push('cs-finish')}
        />
        <CaseStudySummary
          caseStudy={cs}
          path={[{ node_id: 'n1', choice_id: 'ch1' }, { node_id: 'n2' }]}
          persisted
          onRestart={() => calls.push('cs-restart')}
        />
        <MindMapCanvas
          state={{
            nodes: { mm1: { id: 'mm1', label: 'Amor', is_root: true } },
            edges: {},
            positions: { mm1: { x: 0, y: 0 } },
          }}
          onChange={() => calls.push('mm-change')}
          onSave={() => calls.push('mm-save')}
        />
        <WordSearchBuilder
          lessonId="l-1"
          createdBy="u1"
          initial={{
            id: 'ws-init',
            lesson_id: 'l-1',
            title: 'Virtudes',
            size: 8,
            words: ['PAZ', 'AMOR'],
            clues: ['Dom', 'Virtude'],
            grid: [],
            placements: [],
            created_by: 'u1',
            created_at: '2025-01-01T00:00:00Z',
          }}
          service={
            {
              save: async (p: WordSearchPuzzle) => p,
            } as unknown as typeof import('@/application/word-search/WordSearchService').wordSearchService
          }
          onSaved={() => calls.push('ws-saved')}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Acertei/i }));
    fireEvent.click(screen.getByRole('button', { name: /Ouvir com paciência/i }));
    fireEvent.click(screen.getByRole('button', { name: /Gerar \+ salvar/i }));

    await waitFor(() => expect(calls).toContain('ws-saved'));
    expect(calls).toContain('fc-submit');
    expect(calls).toContain('choose:ch1');
    expect(screen.getByText('Caso concluído')).toBeInTheDocument();
  });
});
