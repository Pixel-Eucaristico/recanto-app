import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Sparkles } from 'lucide-react';
import { AccordionMenu } from '@/shared/components/AccordionMenu';
import { UserGrantPicker } from '@/shared/components/UserGrantPicker';
import { CommentModal } from '@/shared/components/CommentModal';
import { EditableCard, EditableGroup } from '@/shared/components/EditableCard';
import { FlipCard } from '@/shared/components/FlipCard';
import { HighlightColorPicker } from '@/shared/components/HighlightColorPicker';
import { Timeline, TimelineItem } from '@/shared/components/Timeline';
import { Tooltip } from '@/shared/components/Tooltip';
import { HoverGallery } from '@/shared/components/HoverGallery';
import { ChartCard } from '@/shared/components/charts/ChartCard';
import { Sparkline } from '@/shared/components/charts/Sparkline';
import { EChartCanvas } from '@/shared/components/charts/EChart/EChartCanvas';
import { RichTextEditor } from '@/shared/components/RichTextEditor';
import {
  FootnoteRefNode,
  $createFootnoteRefNode,
  $isFootnoteRefNode,
} from '@/shared/components/RichTextEditor/FootnoteRefNode';
import {
  ImageNode,
  $createImageNode,
  $isImageNode,
} from '@/shared/components/RichTextEditor/ImageNode';
import {
  editorTheme,
  editorNodes,
  markdownTransformers,
} from '@/shared/components/RichTextEditor/utils/editorConfig';
import { $convertFromMarkdownString, $convertToMarkdownString } from '@lexical/markdown';
import { createEditor } from 'lexical';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

describe('RichTextEditor, Lexical nodes and Shared Widgets', () => {
  it('RichTextEditor monta LexicalComposer, Toolbar e nós customizados', async () => {
    const changes: string[] = [];
    const footnoteCalls: string[] = [];
    const citationCalls: string[] = [];

    render(
      <RichTextEditor
        value={'# Título\n\nParágrafo com **negrito**.'}
        onChange={(md) => changes.push(md)}
        placeholder="Escreva aqui..."
        onRequestFootnote={(insert) => {
          insert('[^1]');
          footnoteCalls.push('called');
        }}
        onRequestCitation={(insert) => {
          insert('(AUTOR, 2025)');
          citationCalls.push('called');
        }}
      />,
    );

    expect(screen.getByTitle('Negrito')).toBeInTheDocument();
    expect(screen.getByTitle('Inserir nota de rodapé')).toBeInTheDocument();
    expect(screen.getByTitle('Citar referência da bibliografia')).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Negrito'));
    fireEvent.click(screen.getByTitle('Itálico'));
    fireEvent.click(screen.getByTitle('Riscado'));
    fireEvent.click(screen.getByTitle('Código'));
    fireEvent.click(screen.getByTitle('Título 2'));
    fireEvent.click(screen.getByTitle('Citação'));
    fireEvent.click(screen.getByTitle('Lista'));
    fireEvent.click(screen.getByTitle('Lista numerada'));
    fireEvent.click(screen.getByTitle('Centralizar'));
    fireEvent.click(screen.getByTitle('Inserir tabela'));
    fireEvent.click(screen.getByTitle('Desfazer'));
    fireEvent.click(screen.getByTitle('Refazer'));
    fireEvent.click(screen.getByTitle('Inserir nota de rodapé'));
    fireEvent.click(screen.getByTitle('Citar referência da bibliografia'));

    expect(footnoteCalls).toEqual(['called']);
    expect(citationCalls).toEqual(['called']);
    await waitFor(() => expect(changes.length).toBeGreaterThan(0));
  });

  it('FootnoteRefNode, ImageNode e TABLE_TRANSFORMER executam round-trip Lexical', () => {
    const editor = createEditor({
      namespace: 'TestLexical',
      theme: editorTheme,
      nodes: editorNodes,
      onError: (err) => {
        throw err;
      },
    });

    let fnJson: unknown;
    let imgJson: unknown;
    let tableExported: string | null = null;

    editor.update(() => {
      $convertFromMarkdownString(
        '| Col A | Col B |\n| --- | --- |\n| 1 | 2 |',
        markdownTransformers,
      );
      tableExported = $convertToMarkdownString(markdownTransformers);

      const fn = $createFootnoteRefNode(3);
      expect($isFootnoteRefNode(fn)).toBe(true);
      expect(fn.getTextContent()).toBe('[^3]');
      expect(fn.isInline()).toBe(true);
      expect(fn.isKeyboardSelectable()).toBe(true);
      fnJson = fn.exportJSON();
      const restoredFn = FootnoteRefNode.importJSON(
        fnJson as { number: number; type: 'footnote-ref'; version: 1 },
      );
      expect(restoredFn.__number).toBe(3);

      const img = $createImageNode('https://cdn.example.com/a.png', 'Legenda');
      expect($isImageNode(img)).toBe(true);
      expect(img.getSrc()).toBe('https://cdn.example.com/a.png');
      expect(img.getAlt()).toBe('Legenda');
      img.setSrc('https://cdn.example.com/b.png');
      img.setAlt('Nova');
      expect(img.isInline()).toBe(false);
      imgJson = img.exportJSON();
      const restoredImg = ImageNode.importJSON(
        imgJson as { src: string; alt: string; type: 'image'; version: 1 },
      );
      expect(restoredImg.getSrc()).toBe('https://cdn.example.com/b.png');
    });

    expect(fnJson).toMatchObject({ type: 'footnote-ref', number: 3 });
    expect(imgJson).toMatchObject({ type: 'image', src: 'https://cdn.example.com/b.png' });
    expect(tableExported).toContain('| Col A | Col B |');
  });

  it('AccordionMenu renderiza árvore recursiva e dispara callbacks', () => {
    const clicks: string[] = [];
    render(
      <AccordionMenu
        size="sm"
        accordion
        items={[
          { label: 'Início', href: '/home' },
          {
            type: 'parent',
            label: 'Biblioteca',
            defaultOpen: true,
            children: [
              { label: 'Livros', onClick: () => clicks.push('livros') },
              {
                type: 'parent',
                label: 'Subcategoria',
                children: [
                  { label: 'Espiritualidade', onClick: () => clicks.push('espiritualidade') },
                ],
              },
            ],
          },
        ]}
      />,
    );

    expect(screen.getByRole('link', { name: 'Início' })).toHaveAttribute('href', '/home');
    fireEvent.click(screen.getByRole('button', { name: 'Livros' }));
    fireEvent.click(screen.getByRole('button', { name: 'Espiritualidade' }));
    expect(clicks).toEqual(['livros', 'espiritualidade']);
  });

  it('UserGrantPicker carrega, filtra e alterna seleção via DI', async () => {
    const changes: string[][] = [];
    render(
      <UserGrantPicker
        selectedUserIds={['u1']}
        onChange={(ids) => changes.push(ids)}
        loadUsers={async () => [
          {
            id: 'u1',
            name: 'Ana Silva',
            email: 'ana@example.com',
            role: 'missionario',
            created_at: '2025-01-01T00:00:00Z',
          },
          {
            id: 'u2',
            name: 'Pedro Souza',
            email: 'pedro@example.com',
            role: 'recantiano',
            created_at: '2025-01-01T00:00:00Z',
          },
        ]}
      />,
    );

    await waitFor(() => expect(screen.getByText('Ana Silva')).toBeInTheDocument());
    const input = screen.getByPlaceholderText('Buscar por nome ou email...');
    fireEvent.change(input, { target: { value: 'pedro' } });
    fireEvent.click(screen.getByRole('button', { name: /Pedro Souza/i }));
    expect(changes[0]).toEqual(['u1', 'u2']);

    fireEvent.click(screen.getByTitle('Remover'));
    expect(changes[1]).toEqual([]);
  });

  it('CommentModal, EditableCard, FlipCard, HighlightColorPicker, Timeline, Tooltip, HoverGallery e Charts funcionam', async () => {
    const actions: string[] = [];
    render(
      <div>
        <CommentModal
          refLabel="1a"
          comments={[
            {
              id: 'c1',
              user_id: 'u1',
              book_id: 'b1',
              ref: '1:1',
              text: 'Comentário inicial',
              created_at: '2025-01-01T00:00:00Z',
              updated_at: '2025-01-02T00:00:00Z',
            },
          ]}
          onAdd={async (t) => {
            actions.push(`add:${t}`);
          }}
          onUpdate={async (id, t) => {
            actions.push(`upd:${id}:${t}`);
          }}
          onDelete={async (id) => {
            actions.push(`del:${id}`);
          }}
          onClose={() => actions.push('close')}
        />

        <EditableGroup>
          <EditableCard
            badge={<span>Item 1</span>}
            preview={<span>Preview 1</span>}
            editor={<span>Editor 1</span>}
            onRemove={() => actions.push('remove')}
            dragHandle
          />
          <EditableCard
            preview={<span>Preview 2</span>}
            editor={<span>Editor 2</span>}
            defaultEditing
          />
        </EditableGroup>

        <FlipCard
          frontContent={<span>Pergunta</span>}
          backContent={<span>Resposta</span>}
          onFlip={(f) => actions.push(`flip:${f}`)}
        />

        <HighlightColorPicker value="yellow" onChange={(c) => actions.push(`color:${c}`)} />

        <Timeline>
          <TimelineItem tone="success" icon={<Sparkles className="w-4 h-4" />}>
            <span>Etapa 1</span>
          </TimelineItem>
          <TimelineItem tone="error">
            <span>Etapa 2</span>
          </TimelineItem>
          <TimelineItem tone="warning">
            <span>Etapa 3</span>
          </TimelineItem>
          <TimelineItem tone="primary">
            <span>Etapa 4</span>
          </TimelineItem>
        </Timeline>

        <Tooltip tip="Ajuda rápida" position="bottom">
          <span>Passar o mouse</span>
        </Tooltip>

        <HoverGallery
          images={[
            { src: '/a.jpg', alt: 'Imagem A' },
            { src: '/b.jpg', alt: 'Imagem B' },
          ]}
        />

        <ChartCard
          title="Participação"
          subtitle="Últimos meses"
          columns={[
            { key: 'mes', label: 'Mês' },
            { key: 'total', label: 'Total', numeric: true },
          ]}
          rows={[{ mes: 'Jan', total: 12 }]}
        >
          <div>Gráfico renderizado</div>
        </ChartCard>

        <Sparkline values={[2, 5, 4, 9]} ariaLabel="Tendência" />
        <EChartCanvas
          ariaLabel="Gráfico de barras"
          buildOption={(t) => ({
            xAxis: { type: 'category', data: ['Jan'], axisLabel: { color: t.inkMuted } },
            yAxis: { type: 'value' },
            series: [{ type: 'bar', data: [10], itemStyle: { color: t.palette[0] } }],
          })}
        />
      </div>,
    );

    fireEvent.click(screen.getByTitle('Verde'));
    fireEvent.click(screen.getByRole('button', { name: /Ver verso/i }));
    fireEvent.click(screen.getByTitle('Ver tabela'));
    expect(screen.getByText('Jan')).toBeInTheDocument();
    expect(actions).toContain('color:green');
    expect(actions).toContain('flip:true');

    fireEvent.click(screen.getAllByTitle('Remover')[0]);
    expect(actions).toContain('del:c1');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(actions).toContain('close');
  });
});
