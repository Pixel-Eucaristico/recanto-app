import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BlockReader } from '@/features/library/components/BookReader/components/BlockReader';
import type { BookBlock, HighlightColor, TagColor } from '@/domain/library/types';

function renderBlock(
  block: BookBlock,
  onAddHighlight: (color: HighlightColor, text: string, occurrence?: number) => void,
  onAddTag: (text: string, color: TagColor) => void,
) {
  const noOp = () => {};
  return render(
    <BlockReader
      block={block}
      chapter={1}
      fontPx={16}
      isBookmarked={false}
      onBookmark={noOp}
      onVisible={noOp}
      blockHighlights={[]}
      commentCount={0}
      blockTags={[]}
      onAddHighlight={onAddHighlight}
      onRemoveHighlight={noOp}
      onAddTag={onAddTag}
      onRemoveTag={noOp}
      onOpenComment={noOp}
    />,
  );
}

describe('Wave 13 — BlockReader user selection and tag actions', () => {
  it('highlights the selected repeated occurrence using its document position', () => {
    const highlighted: Array<{ color: HighlightColor; text: string; occurrence?: number }> = [];
    const view = renderBlock(
      { id: 'paragraph-1', kind: 'paragraph', ref: '1:4', content: 'fé fé fé' },
      (color, text, occurrence) => highlighted.push({ color, text, occurrence }),
      () => {},
    );
    const block = view.container.querySelector('.book-reader-block');
    const textNode = view.container.querySelector('.book-reader-block .prose p')?.firstChild;
    expect(block).not.toBeNull();
    expect(textNode?.nodeType).toBe(Node.TEXT_NODE);

    const range = document.createRange();
    range.setStart(textNode!, 3);
    range.setEnd(textNode!, 5);
    Object.defineProperty(range, 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ left: 10, top: 20, width: 40, height: 16, right: 50, bottom: 36 }),
    });
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);

    fireEvent.mouseUp(block!);
    fireEvent.click(screen.getByRole('button', { name: 'Amarelo' }));

    expect(highlighted).toEqual([{ color: 'yellow', text: 'fé', occurrence: 2 }]);
    expect(window.getSelection()?.isCollapsed).toBe(true);
    view.unmount();
  });

  it('opens hidden paragraph controls and saves a colored tag', () => {
    const tags: Array<{ text: string; color: TagColor }> = [];
    const view = renderBlock(
      { id: 'paragraph-2', kind: 'paragraph', ref: '1:1', content: 'Texto do capítulo' },
      () => {},
      (text, color) => tags.push({ text, color }),
    );

    fireEvent.click(screen.getByRole('button', { name: /Mostrar mais/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Marcadores do parágrafo' }));
    fireEvent.change(screen.getByPlaceholderText('Texto do marcador...'), {
      target: { value: 'Oração' },
    });
    fireEvent.click(screen.getByTitle('Azul'));
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));

    expect(tags).toEqual([{ text: 'Oração', color: 'blue' }]);
    view.unmount();
  });
});
