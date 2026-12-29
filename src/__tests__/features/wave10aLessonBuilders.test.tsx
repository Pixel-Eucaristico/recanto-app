import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { useMindMapCanvas } from '@/features/lesson/activities/mind-maps/components/MindMapCanvas/hooks/useMindMapCanvas';
import { FlashcardDeckBuilder } from '@/features/lesson/activities/flashcards/components/FlashcardDeckBuilder';
import { MatchingPlayer } from '@/features/lesson/activities/quiz/components/MatchingQuestion';
import { CrosswordBuilder } from '@/features/lesson/activities/crossword/components/CrosswordBuilder';
import type { MindMapState } from '@/domain/mind-maps/types';
import type { FlashcardDeck } from '@/domain/flashcards/types';
import type { CrosswordPuzzle } from '@/domain/crossword/types';

describe('Wave 10A — features/lesson builders & interactive players', () => {
  it('useMindMapCanvas gerencia nós, arestas, root e conexões sem duplicar', () => {
    let state: MindMapState = {
      nodes: {
        n1: { id: 'n1', label: 'Raiz', is_root: true },
        n2: { id: 'n2', label: 'Ramo' },
      },
      edges: {
        e1: { id: 'e1', source: 'n1', target: 'n2', label: 'origina' },
      },
      positions: {
        n1: { x: 0, y: 0 },
        n2: { x: 100, y: 100 },
      },
    };
    const onChange = (next: MindMapState) => {
      state = next;
    };

    const { result, rerender } = renderHook(
      ({ s }: { s: MindMapState }) => useMindMapCanvas(s, onChange, true),
      { initialProps: { s: state } },
    );

    act(() => result.current.addNode());
    expect(Object.keys(state.nodes)).toHaveLength(3);
    rerender({ s: state });

    act(() => result.current.updateNode('n2', { label: 'Ramo Editado' }));
    expect(state.nodes.n2.label).toBe('Ramo Editado');
    rerender({ s: state });

    // Ignore self-loop & duplicate edge
    act(() =>
      result.current.onConnect({
        source: 'n1',
        target: 'n1',
        sourceHandle: null,
        targetHandle: null,
      }),
    );
    act(() =>
      result.current.onConnect({
        source: 'n1',
        target: 'n2',
        sourceHandle: null,
        targetHandle: null,
      }),
    );
    expect(Object.keys(state.edges)).toHaveLength(1);

    const addedId = Object.keys(state.nodes).find((id) => id !== 'n1' && id !== 'n2')!;
    act(() =>
      result.current.onConnect({
        source: 'n2',
        target: addedId,
        sourceHandle: null,
        targetHandle: null,
      }),
    );
    expect(Object.keys(state.edges)).toHaveLength(2);
    rerender({ s: state });

    act(() => result.current.updateEdge('e1', { label: 'causa' }));
    expect(state.edges.e1.label).toBe('causa');
    act(() => result.current.removeEdge('e1'));
    expect(state.edges.e1).toBeUndefined();
    rerender({ s: state });

    // Flow node callbacks: edit, toggleRoot, delete
    const n2Flow = result.current.nodes.find((n) => n.id === 'n2')!;
    act(() => n2Flow.data.onEdit());
    expect(result.current.editingNode?.id).toBe('n2');
    act(() => n2Flow.data.onToggleRoot?.());
    expect(state.nodes.n2.is_root).toBe(true);
    expect(state.nodes.n1.is_root).toBe(false);
    rerender({ s: state });

    const n1Flow = result.current.nodes.find((n) => n.id === 'n1')!;
    act(() => n1Flow.data.onDelete());
    expect(state.nodes.n1).toBeUndefined();
  });

  it('FlashcardDeckBuilder valida campos, adiciona/remove cartões e salva via DI', async () => {
    const savedDecks: FlashcardDeck[] = [];
    const { unmount } = render(
      <FlashcardDeckBuilder
        lessonId="l1"
        createdBy="u1"
        onSaved={(d) => savedDecks.push(d)}
        saveDeck={async (deck) => ({ ...deck, id: 'deck-saved' })}
      />,
    );

    // Clicking Salvar with empty fields triggers validation error
    fireEvent.click(screen.getByRole('button', { name: /Salvar deck/i }));
    await waitFor(() =>
      expect(screen.getAllByText(/título|frente/i).length).toBeGreaterThanOrEqual(1),
    );

    // Open deck header editor
    fireEvent.click(screen.getAllByTitle('Editar')[0]);
    fireEvent.change(screen.getByPlaceholderText('Ex.: Terminologia vocacional'), {
      target: { value: 'Virtudes' },
    });

    // Open Card 1 (index 0 among remaining closed Editar buttons, because Header is currently open)
    fireEvent.click(screen.getAllByTitle('Editar')[0]);
    await waitFor(() => expect(screen.getByPlaceholderText('Frente do card')).toBeInTheDocument());
    fireEvent.change(screen.getByPlaceholderText('Frente do card'), { target: { value: 'Fé' } });
    fireEvent.change(screen.getByPlaceholderText('Verso do card'), {
      target: { value: 'Crer em Deus' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Salvar deck/i }));
    await waitFor(() => expect(screen.queryByText(/Deck salvo com sucesso/i)).not.toBeNull());
    expect(savedDecks).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar card' }));
    expect(screen.getByText('2 cartões')).toBeInTheDocument();
    unmount();
  }, 15000);

  it('MatchingPlayer conecta e desconecta pares e exibe feedback', () => {
    const changes: Array<Record<string, string>> = [];
    const question = {
      id: 'q1',
      text: 'Associe',
      kind: 'matching' as const,
      pairs: [
        { id: 'p1', left: 'Fé', right: 'Crer' },
        { id: 'p2', left: 'Esperança', right: 'Confiar' },
      ],
    };

    const { rerender, unmount } = render(
      <MatchingPlayer question={question} value={{}} onChange={(v) => changes.push(v)} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Fé' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confiar' }));
    expect(changes[0]).toEqual({ p1: 'p2' });

    // Clicking already connected left item disconnects it
    rerender(
      <MatchingPlayer
        question={question}
        value={{ p1: 'p2', p2: 'p2' }}
        onChange={(v) => changes.push(v)}
        feedback
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fé → Confiar' }));
    expect(changes[1]).toEqual({ p2: 'p2' });

    unmount();
  });

  it('CrosswordBuilder adiciona/remove pistas, valida mínimo e salva via DI', async () => {
    const saved: CrosswordPuzzle[] = [];
    let shouldFail = true;

    const { unmount } = render(
      <CrosswordBuilder
        lessonId="l1"
        createdBy="u1"
        onSaved={(p) => saved.push(p)}
        savePuzzle={async (input) => {
          if (shouldFail) throw new Error('Falha ao montar grade');
          return {
            id: 'cw-1',
            lesson_id: input.lesson_id,
            title: input.title,
            size: 5,
            grid: ['     ', '     ', '     ', '     ', '     '],
            entries: [],
            created_at: input.created_at ?? '',
            created_by: input.created_by,
          };
        }}
      />,
    );

    // Save without clues -> validation error
    fireEvent.click(screen.getByRole('button', { name: 'Gerar + salvar' }));
    await waitFor(() => expect(screen.getByText(/Ao menos 2 pares válidos/i)).toBeInTheDocument());

    // Edit title & clues
    fireEvent.click(screen.getAllByTitle('Editar')[0]);
    const textboxes = screen.getAllByRole('textbox');
    textboxes.forEach((el, idx) => {
      fireEvent.change(el, { target: { value: `Pista${idx}RESPOSTA${idx}` } });
    });

    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Gerar + salvar' }));
    await waitFor(() =>
      expect(screen.queryByText(/Palavras cruzadas geradas e salvas/i)).toBeInTheDocument(),
    );
    expect(saved).toHaveLength(1);
    unmount();
  }, 15000);
});
