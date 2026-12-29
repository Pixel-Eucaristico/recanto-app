import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createEditor, $createParagraphNode, $createTextNode, $getRoot } from 'lexical';
import { HeadingNode, QuoteNode } from '@lexical/rich-text';
import { ListItemNode, ListNode } from '@lexical/list';
import { LinkNode } from '@lexical/link';
import { CodeNode } from '@lexical/code';
import {
  TableCellNode,
  TableNode,
  TableRowNode,
  $createTableCellNode,
  $createTableNode,
  $createTableRowNode,
  TableCellHeaderStates,
} from '@lexical/table';
import type { MediaAsset } from '@/domain/media/types';
import type { BookComment } from '@/domain/library/types';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { RichTextEditor } from '@/shared/components/RichTextEditor';
import {
  ImageNode,
  $createImageNode,
  $isImageNode,
  IMAGE_TRANSFORMER,
} from '@/shared/components/RichTextEditor/ImageNode';
import {
  FootnoteRefNode,
  $createFootnoteRefNode,
  $isFootnoteRefNode,
  FOOTNOTE_REF_TRANSFORMER,
} from '@/shared/components/RichTextEditor/FootnoteRefNode';
import { TABLE_TRANSFORMER } from '@/shared/components/RichTextEditor/utils/tableTransformer';
import { MarkdownField } from '@/shared/components/MarkdownField';
import { FillBlankField } from '@/shared/components/FillBlankField';
import { CommentModal } from '@/shared/components/CommentModal';
import { AccordionMenu } from '@/shared/components/AccordionMenu';
import { BaseRepository, type BaseRepositoryOps } from '@/shared/firebase/BaseRepository';

const sampleAuth: AuthContextProps = {
  user: {
    id: 'u-shared',
    name: 'Maria',
    email: 'maria@example.com',
    role: 'admin',
    created_at: '2025-01-01T00:00:00Z',
  },
  authProviders: ['password'],
  login: async () => {},
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: () => true,
  loading: false,
  dynamicPermissions: {},
  permissionsLoaded: true,
};

const sampleAssets: MediaAsset[] = [
  {
    id: 'asset-1',
    hash: 'h1',
    url: 'https://cdn.example.com/img1.png',
    kind: 'image',
    mime: 'image/png',
    size: 100,
    name: 'img1.png',
    uploaded_by: 'u1',
    created_at: '2025-01-01T00:00:00Z',
  },
];

describe('Wave 10A — src/shared RichTextEditor, widgets & BaseRepository', () => {
  beforeEach(() => {
    window.matchMedia = ((query: string) => ({
      matches: query.includes('max-width: 767px') || query.includes('dark'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  });

  it('RichTextEditor Toolbar, headings H1-H6, listas, tabela e resizer funcionam sem erros', async () => {
    const changes: string[] = [];
    const footnoteCalls: number[] = [];

    const { container, unmount } = render(
      <AuthContext.Provider value={sampleAuth}>
        <RichTextEditor
          value={
            '# T1\n\n## T2\n\n### T3\n\n| A | B |\n| --- | --- |\n| celula1 | celula2 |\n\nParagrafo[^1]'
          }
          onChange={(v) => changes.push(v)}
          onRequestFootnote={(insertAtCursor) => {
            footnoteCalls.push(1);
            insertAtCursor('2');
            return 2;
          }}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => {
      expect(container.querySelector('[contenteditable="true"]')).toBeInTheDocument();
    });

    // Progressive headings H1..H6 (since #/##/### exist in value, H4 shows immediately)
    for (const title of ['Negrito', 'Itálico', 'Sublinhado', 'Tachado', 'Código inline']) {
      const btn = container.querySelector(`button[title^="${title}"]`);
      if (btn) fireEvent.click(btn);
    }

    for (const title of [
      'Título 1',
      'Título 2',
      'Título 3',
      'Título 4',
      'Lista com marcadores',
      'Lista numerada',
      'Citação',
      'Alinhar à esquerda',
      'Centralizar',
      'Alinhar à direita',
      'Justificar',
      'Inserir nota de rodapé',
    ]) {
      const btn = container.querySelector(`button[title*="${title}"]`);
      if (btn) fireEvent.click(btn);
    }
    expect(footnoteCalls.length).toBeGreaterThanOrEqual(1);

    // Click inside rendered table cell or insert new table to expose contextual table buttons
    const insertTableBtn = container.querySelector('button[title*="Inserir tabela"]');
    if (insertTableBtn) fireEvent.click(insertTableBtn);

    const editable = container.querySelector('[contenteditable="true"]') as HTMLElement;
    const cell = editable.querySelector('td, th') as HTMLElement | null;
    if (cell) {
      Object.defineProperty(cell, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({
          left: 0,
          right: 100,
          top: 0,
          bottom: 30,
          width: 100,
          height: 30,
          x: 0,
          y: 0,
          toJSON: () => {},
        }),
      });
      fireEvent.mouseDown(cell);
      fireEvent.focus(editable);
      fireEvent.click(cell);

      // Simulate TableCellResizerPlugin drag resize
      fireEvent(
        editable,
        new MouseEvent('pointermove', { bubbles: true, clientX: 100, clientY: 10 }),
      );
      fireEvent(
        editable,
        new MouseEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 10 }),
      );
      fireEvent(
        document,
        new MouseEvent('pointermove', { bubbles: true, clientX: 140, clientY: 10 }),
      );
      fireEvent(
        document,
        new MouseEvent('pointerup', { bubbles: true, clientX: 140, clientY: 10 }),
      );
    }

    for (const title of [
      'Linha abaixo',
      'Linha acima',
      'Coluna à direita',
      'Coluna à esquerda',
      'cabeçalho',
      'Remover coluna',
      'Remover linha',
      'Remover tabela',
    ]) {
      const btn = container.querySelector(`button[title*="${title}"]`);
      if (btn) fireEvent.click(btn);
    }

    // Open image picker from toolbar and insert via URL tab
    const imgBtn = container.querySelector('button[title="Inserir imagem"]');
    if (imgBtn) {
      fireEvent.click(imgBtn);
      await waitFor(() => expect(screen.getByRole('tab', { name: /URL/i })).toBeInTheDocument());
      fireEvent.click(screen.getByRole('tab', { name: /URL/i }));
      fireEvent.change(screen.getByPlaceholderText('https://...'), {
        target: { value: 'https://cdn.example.com/inserted.png' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Inserir' }));
    }

    await waitFor(() => expect(changes.length).toBeGreaterThan(0));
    unmount();
  }, 15000);

  it('ImageNode, FootnoteRefNode e TABLE_TRANSFORMER cobrem serialização e transformação', () => {
    const editor = createEditor({
      nodes: [
        HeadingNode,
        QuoteNode,
        ListNode,
        ListItemNode,
        LinkNode,
        CodeNode,
        TableNode,
        TableRowNode,
        TableCellNode,
        ImageNode,
        FootnoteRefNode,
      ],
    });

    editor.update(() => {
      const root = $getRoot();
      const img = $createImageNode('https://cdn.example.com/a.png', 'Legenda');
      expect($isImageNode(img)).toBe(true);
      expect(img.isInline()).toBe(false);
      expect(img.getSrc()).toBe('https://cdn.example.com/a.png');
      expect(img.getAlt()).toBe('Legenda');
      img.setSrc('https://cdn.example.com/b.png');
      img.setAlt('Nova');
      const imgJson = img.exportJSON();
      const importedImg = ImageNode.importJSON(imgJson);
      expect(importedImg.getSrc()).toBe('https://cdn.example.com/b.png');
      expect(IMAGE_TRANSFORMER.export(img, () => '')).toBe(
        '![Nova](https://cdn.example.com/b.png)',
      );

      const p = $createParagraphNode();
      const fn = $createFootnoteRefNode(3);
      expect($isFootnoteRefNode(fn)).toBe(true);
      expect(fn.isInline()).toBe(true);
      expect(fn.isKeyboardSelectable()).toBe(true);
      expect(fn.getTextContent()).toBe('[^3]');
      fn.exportJSON();
      const fnImported = FootnoteRefNode.importJSON({
        ...fn.exportJSON(),
        number: 5,
      });
      expect(fnImported.getTextContent()).toBe('[^5]');
      expect(
        FOOTNOTE_REF_TRANSFORMER.export?.(
          fn,
          () => '',
          () => '',
        ),
      ).toBe('[^3]');

      const targetText = $createTextNode('[^7]');
      p.append(img, targetText);
      root.append(p);

      FOOTNOTE_REF_TRANSFORMER.replace?.(targetText, ['[^7]', '7'] as unknown as RegExpMatchArray);
      expect(TABLE_TRANSFORMER.export?.(p, () => '')).toBeNull();

      const tbl = $createTableNode();
      const row1 = $createTableRowNode();
      const c1 = $createTableCellNode(TableCellHeaderStates.ROW);
      c1.append($createParagraphNode().append($createTextNode('H1')));
      const c2 = $createTableCellNode(TableCellHeaderStates.ROW);
      c2.append($createParagraphNode().append($createTextNode('H2')));
      row1.append(c1, c2);

      const row2 = $createTableRowNode();
      const d1 = $createTableCellNode(TableCellHeaderStates.NO_STATUS);
      d1.append($createParagraphNode().append($createTextNode('V1')));
      const d2 = $createTableCellNode(TableCellHeaderStates.NO_STATUS);
      d2.append($createParagraphNode().append($createTextNode('V2')));
      row2.append(d1, d2);
      tbl.append(row1, row2);
      root.append(tbl);

      const mdTable = TABLE_TRANSFORMER.export?.(tbl, () => '');
      expect(mdTable).toContain('| H1 | H2 |');
      expect(mdTable).toContain('| V1 | V2 |');

      TABLE_TRANSFORMER.handleImportAfterStartMatch?.({
        lines: ['| X | Y |', '| --- | --- |', '| 1 | 2 |'],
        rootNode: root,
        startLineIndex: 0,
        startMatch: ['| X | Y |', ' X | Y '] as unknown as RegExpMatchArray,
        transformer: TABLE_TRANSFORMER,
      });
      expect(root.getChildrenSize()).toBeGreaterThan(2);
    });
  });

  it('MarkdownField (mobile) e FillBlankField (lacuna modal e dark mode) funcionam', async () => {
    const mdChanges: string[] = [];
    const fbChanges: string[] = [];
    const mediaApi = {
      listRecent: async () => sampleAssets,
      search: async () => sampleAssets,
    };

    const { container, unmount } = render(
      <div>
        <MarkdownField
          value={'### Subtitulo\n\nTexto base'}
          onChange={(v) => mdChanges.push(v)}
          placeholder="MD..."
          mediaApi={mediaApi}
          autoGrow
        />
        <FillBlankField
          value="Texto sem lacuna"
          onChange={(v) => fbChanges.push(v)}
          placeholder="FB..."
        />
      </div>,
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText('MD...')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('FB...')).toBeInTheDocument();
    });

    // Trigger dark theme MutationObserver
    act(() => {
      document.documentElement.setAttribute('data-theme', 'dark');
    });

    // Click FillBlankField blank command with empty selection -> opens Inserir lacuna modal
    const blankBtn = container.querySelector('button[title="Inserir lacuna"]');
    expect(blankBtn).toBeInTheDocument();
    if (blankBtn) {
      fireEvent.click(blankBtn);
      await waitFor(() =>
        expect(screen.getByPlaceholderText('ex.: caridade, amor')).toBeInTheDocument(),
      );
      fireEvent.change(screen.getByPlaceholderText('ex.: caridade, amor'), {
        target: { value: 'graca' },
      });
      fireEvent.click(screen.getByRole('button', { name: 'Inserir' }));
      expect(fbChanges.some((v) => v.includes('{{graca}}'))).toBe(true);
    }

    document.documentElement.removeAttribute('data-theme');
    unmount();
  }, 15000);

  it('CommentModal suporta adicionar, editar, apagar e fechar notas', async () => {
    const added: string[] = [];
    const updated: Array<{ id: string; text: string }> = [];
    const deleted: string[] = [];
    let closed = 0;

    const comments: BookComment[] = [
      {
        id: 'c-1',
        book_id: 'b-1',
        user_id: 'u-1',
        ref: '10',
        text: 'Nota inicial',
        created_at: '2025-01-01T00:00:00Z',
        updated_at: '2025-01-02T00:00:00Z',
      },
    ];

    const { unmount } = render(
      <CommentModal
        refLabel="p. 10"
        comments={comments}
        onAdd={async (t) => {
          added.push(t);
        }}
        onUpdate={async (id, t) => {
          updated.push({ id, text: t });
        }}
        onDelete={async (id) => {
          deleted.push(id);
        }}
        onClose={() => {
          closed += 1;
        }}
      />,
    );

    expect(screen.getByText('p. 10')).toBeInTheDocument();
    expect(screen.getByText(/Editado/)).toBeInTheDocument();

    fireEvent.click(screen.getByTitle('Editar'));
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(updated).toEqual([{ id: 'c-1', text: 'Nota inicial' }]));

    fireEvent.click(screen.getByTitle('Remover'));
    expect(deleted).toEqual(['c-1']);

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(closed).toBe(1);
    expect(added).toEqual([]);
    unmount();
  }, 15000);

  it('AccordionMenu renderiza hierarquia aninhada, accordion e estados leaf', () => {
    const clicked: string[] = [];
    const { container, unmount } = render(
      <AccordionMenu
        size="sm"
        accordion
        items={[
          { label: 'Início', href: '/home', active: true },
          { label: 'Ação', onClick: () => clicked.push('acao') },
          { label: 'Desabilitado', disabled: true },
          {
            type: 'parent',
            label: 'Grupo Pai',
            defaultOpen: true,
            children: [
              { label: 'Filho 1', href: '/f1' },
              {
                type: 'parent',
                label: 'Subgrupo A',
                defaultOpen: true,
                children: [{ label: 'Neto A', href: '/na' }],
              },
              {
                type: 'parent',
                label: 'Subgrupo B',
                children: [{ label: 'Neto B', onClick: () => clicked.push('nb') }],
              },
            ],
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Ação' }));
    expect(clicked).toContain('acao');
    expect(screen.getByText('Desabilitado').closest('li')).toHaveClass('menu-disabled');

    const detailsList = container.querySelectorAll('details');
    expect(detailsList.length).toBeGreaterThanOrEqual(3);
    // Simulate toggle on Subgrupo B
    const lastDetails = detailsList[detailsList.length - 1] as HTMLDetailsElement;
    lastDetails.open = true;
    fireEvent(lastDetails, new Event('toggle'));

    unmount();
  });

  it('BaseRepository delega todas as operações CRUD, filtros e snapshot', async () => {
    const calls: string[] = [];
    let unsubCalled = false;

    const ops: BaseRepositoryOps = {
      create: async (col, data) => {
        calls.push(`create:${col}:${String(data.name)}`);
        return 'new-1';
      },
      get: async (col, id) => {
        calls.push(`get:${col}:${id}`);
        return { id, name: 'Teste' };
      },
      list: async (col, orderBy) => {
        calls.push(`list:${col}:${orderBy ?? 'none'}`);
        return [{ id: '1', data: { name: 'A' } }];
      },
      update: async (col, id, data) => {
        calls.push(`update:${col}:${id}:${String(data.name ?? '')}`);
      },
      delete: async (col, id) => {
        calls.push(`delete:${col}:${id}`);
      },
      queryByFilters: async (col, filters, opts) => {
        calls.push(`query:${col}:${filters.length}:${opts?.limitCount ?? 0}`);
        return [{ id: 'q1', data: { name: 'Q' } }];
      },
      onSnapshot: (col, cb) => {
        calls.push(`snap:${col}`);
        cb([{ id: 's1', data: { name: 'S' } }]);
        return () => {
          unsubCalled = true;
        };
      },
    };

    const repo = new BaseRepository<{ id: string; name: string }>('items', ops);
    const created = await repo.create({ name: 'Novo' });
    expect(created.id).toBe('new-1');
    expect(created.name).toBe('Novo');
    await expect(repo.get('1')).resolves.toEqual({ id: '1', name: 'Teste' });
    await expect(repo.list()).resolves.toHaveLength(1);
    await expect(repo.list('created_at')).resolves.toHaveLength(1);
    await repo.update('1', { name: 'Atualizado' });
    await repo.delete('1');
    await expect(
      repo.queryByFilters([{ field: 'name', operator: '==', value: 'A' }], {
        orderByField: 'name',
        limitCount: 5,
      }),
    ).resolves.toHaveLength(1);

    const seen: number[] = [];
    const unsub = repo.onSnapshot((items) => seen.push(items.length));
    unsub();
    expect(seen).toEqual([1]);
    expect(unsubCalled).toBe(true);
    expect(calls).toHaveLength(9);
  });
});
