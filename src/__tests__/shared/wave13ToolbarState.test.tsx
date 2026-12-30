import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $createParagraphNode, $createTextNode, $getRoot } from 'lexical';
import { $createHeadingNode, $createQuoteNode } from '@lexical/rich-text';
import { $createListItemNode, $createListNode } from '@lexical/list';
import { Toolbar } from '@/shared/components/RichTextEditor/components/Toolbar';
import { editorNodes, editorTheme } from '@/shared/components/RichTextEditor/utils/editorConfig';

type SeedTarget =
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'quote'
  | 'bullet'
  | 'number'
  | 'left'
  | 'center'
  | 'right';

function SeedSelection({ target }: { target: SeedTarget }) {
  const [editor] = useLexicalComposerContext();
  return (
    <button
      type="button"
      onClick={() => {
        editor.update(() => {
          const root = $getRoot();
          root.clear();
          if (/^h[1-6]$/.test(target)) {
            const node = $createHeadingNode(target as `h${1 | 2 | 3 | 4 | 5 | 6}`);
            node.append($createTextNode(`Texto ${target}`));
            root.append(node);
            node.selectStart();
          } else if (target === 'quote') {
            const node = $createQuoteNode();
            node.append($createTextNode('Texto citado'));
            root.append(node);
            node.selectStart();
          } else if (target === 'bullet' || target === 'number') {
            const list = $createListNode(target);
            const item = $createListItemNode();
            item.append($createTextNode('Item'));
            list.append(item);
            root.append(list);
            item.selectStart();
          } else if (target === 'left' || target === 'center' || target === 'right') {
            const paragraph = $createParagraphNode().append($createTextNode('Texto alinhado'));
            paragraph.setFormat(target);
            root.append(paragraph);
            paragraph.selectStart();
          }
        });
      }}
    >
      Seed {target}
    </button>
  );
}

describe('Wave 13 — RichText Toolbar active selection state', () => {
  it('reflects heading levels, quote, lists and paragraph alignment from the Lexical selection', async () => {
    render(
      <LexicalComposer
        initialConfig={{
          namespace: 'Wave13ToolbarState',
          theme: editorTheme,
          nodes: editorNodes,
          onError: (error) => {
            throw error;
          },
        }}
      >
        <div>
          <SeedSelection target="h1" />
          <SeedSelection target="h2" />
          <SeedSelection target="h3" />
          <SeedSelection target="h4" />
          <SeedSelection target="h5" />
          <SeedSelection target="h6" />
          <SeedSelection target="quote" />
          <SeedSelection target="bullet" />
          <SeedSelection target="number" />
          <SeedSelection target="left" />
          <SeedSelection target="center" />
          <SeedSelection target="right" />
        </div>
        <Toolbar />
        <RichTextPlugin
          contentEditable={<ContentEditable />}
          placeholder={null}
          ErrorBoundary={LexicalErrorBoundary}
        />
      </LexicalComposer>,
    );

    for (const level of [1, 2, 3, 4, 5, 6]) {
      fireEvent.click(screen.getByRole('button', { name: `Seed h${level}` }));
      await waitFor(() => {
        expect(screen.getByTitle(`Título ${level}`)).toHaveAttribute('aria-pressed', 'true');
      });
    }

    fireEvent.click(screen.getByRole('button', { name: 'Seed quote' }));
    await waitFor(() =>
      expect(screen.getByTitle('Citação')).toHaveAttribute('aria-pressed', 'true'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Seed bullet' }));
    await waitFor(() => expect(screen.getByTitle('Lista')).toHaveAttribute('aria-pressed', 'true'));
    fireEvent.click(screen.getByRole('button', { name: 'Seed number' }));
    await waitFor(() =>
      expect(screen.getByTitle('Lista numerada')).toHaveAttribute('aria-pressed', 'true'),
    );

    for (const [format, title] of [
      ['left', 'Alinhar à esquerda'],
      ['center', 'Centralizar'],
      ['right', 'Alinhar à direita'],
    ] as const) {
      fireEvent.click(screen.getByRole('button', { name: `Seed ${format}` }));
      await waitFor(() => expect(screen.getByTitle(title)).toHaveAttribute('aria-pressed', 'true'));
    }
  });
});
