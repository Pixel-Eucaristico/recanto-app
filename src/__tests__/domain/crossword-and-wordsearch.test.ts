import { CrosswordEntity } from '@/domain/crossword/entities/Crossword';
import { WordSearchEntity } from '@/domain/word-search/entities/WordSearch';

describe('domain/crossword', () => {
  it('normalizes accented strings and validates generated entries in userGrid', () => {
    expect(CrosswordEntity.normalize('Missão & Fé 2026!')).toBe('MISSAOFE');

    const result = CrosswordEntity.generate(
      [
        { clue: 'Virtude teologal', answer: 'caridade' },
        { clue: 'Mãe de Jesus', answer: 'Maria' },
        { clue: 'Sacramento', answer: 'amor' },
        { clue: 'Sem interseção provável', answer: 'zzz' },
      ],
      1,
    );

    expect(result.size).toBeGreaterThanOrEqual(8);
    expect(result.entries).toHaveLength(4);

    const charGrid = result.grid.map((row) => row.split(''));
    for (const entry of result.entries) {
      expect(CrosswordEntity.isEntryCorrect(entry, charGrid)).toBe(true);
    }

    const brokenGrid = charGrid.map((row) => [...row]);
    const first = result.entries[0];
    brokenGrid[first.row][first.col] = first.answer[0] === 'X' ? 'Y' : 'X';
    expect(CrosswordEntity.isEntryCorrect(first, brokenGrid)).toBe(false);
  });

  it('throws when no valid words with 2+ letters are supplied', () => {
    expect(() => CrosswordEntity.generate([{ clue: 'Curta', answer: 'A' }])).toThrow(
      'Nenhuma palavra válida.',
    );
  });
});

describe('domain/word-search', () => {
  it('normalizes words, calculates minGridSize, generates grid, and matches selections forward/reverse', () => {
    expect(WordSearchEntity.normalizeWord('Oração 123')).toBe('ORACAO');
    expect(WordSearchEntity.minGridSize(['fé'])).toBe(10);
    expect(WordSearchEntity.minGridSize(['misericordia'])).toBe(14);

    const { grid, placements } = WordSearchEntity.generate(['amor', 'paz', 'fe'], 10);
    expect(grid).toHaveLength(10);
    expect(grid.every((row) => row.length === 10)).toBe(true);
    expect(placements).toHaveLength(3);

    const p = placements[0];
    const dirOffsets: Record<string, [number, number]> = {
      horizontal: [0, 1],
      'horizontal-reverse': [0, -1],
      vertical: [1, 0],
      'vertical-reverse': [-1, 0],
      'diagonal-down': [1, 1],
      'diagonal-down-reverse': [1, -1],
      'diagonal-up': [-1, 1],
      'diagonal-up-reverse': [-1, -1],
    };
    const [dr, dc] = dirOffsets[p.direction];
    const cells = Array.from({ length: p.word.length }, (_, i) => ({
      row: p.row + dr * i,
      col: p.col + dc * i,
    }));

    expect(WordSearchEntity.cellAt(grid, p.row, p.col)).toBe(p.word[0]);
    expect(WordSearchEntity.cellAt(grid, 99, 99)).toBe('');
    expect(WordSearchEntity.matchSelection(placements, cells)).toBe(p.word);
    expect(WordSearchEntity.matchSelection(placements, [...cells].reverse())).toBe(p.word);
    expect(WordSearchEntity.matchSelection(placements, [{ row: 0, col: 0 }])).toBeNull();
    expect(
      WordSearchEntity.matchSelection(placements, [
        { row: -1, col: -1 },
        { row: -2, col: -2 },
        { row: -3, col: -3 },
        { row: -4, col: -4 },
      ]),
    ).toBeNull();
  });

  it('throws when a word cannot fit in the requested grid size', () => {
    expect(() => WordSearchEntity.generate(['misericordioso'], 4)).toThrow(
      'Não foi possível encaixar',
    );
  });
});
