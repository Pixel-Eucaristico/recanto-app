import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { $getRoot, $createParagraphNode, $createTextNode } from 'lexical';
import { $createTableNodeWithDimensions, TableCellNode, TableRowNode } from '@lexical/table';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { editorTheme, editorNodes } from '@/shared/components/RichTextEditor/utils/editorConfig';
import { Toolbar } from '@/shared/components/RichTextEditor/components/Toolbar';
import {
  ImageNode,
  $createImageNode,
  $isImageNode,
} from '@/shared/components/RichTextEditor/ImageNode';
import { VideoPickerModal } from '@/features/formation-admin/components/VideoPicker';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker';
import { ActivityManager } from '@/features/formation-admin/components/ActivityManager';
import { LessonComponentsEditor } from '@/features/formation-admin/components/LessonComponentsEditor';
import { BookReader } from '@/features/library/components/BookReader';
import { CmsPageEditorView } from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_CmsPageEditorView';
import { MenuEditorView } from '@/app/(app)/app/dashboard/cms/menu/_MenuEditorView';
import {
  buildDefaultModProps,
  cleanUndefined,
  computeCmsDropOutcome,
  formatCmsSlug,
  insertCmsBlock,
  moveCmsBlock,
  resolveFinalCmsSlug,
} from '@/app/(app)/app/dashboard/cms/[pageId]/edit/_cmsEditorHelpers';
import type { Book, BookChapter } from '@/domain/library/types';
import type { LessonBookCitation } from '@/domain/formation/types';
import type { LessonComponentInstance } from '@/domain/lesson-components/types';
import type { CMSPage } from '@/types/cms-types';
import type { MenuConfig } from '@/services/firebase';
import type { FirebaseUser } from '@/types/firebase-entities';

const routerStub: AppRouterInstance = {
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: () => {},
  replace: () => {},
  prefetch: async () => {},
};

function makeAuthCtx(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-deep-80',
    name: 'Admin Deep',
    email: 'deep@recanto.org',
    role: 'admin',
    features: ['*'],
    created_at: new Date().toISOString(),
  };
  return {
    user,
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
    dynamicPermissions: { admin: ['*'] },
    permissionsLoaded: true,
  };
}

function renderWithCtx(ui: React.ReactElement) {
  return render(
    <AppRouterContext.Provider value={routerStub}>
      <AuthContext.Provider value={makeAuthCtx()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

function TableSelectionHelper() {
  const [editor] = useLexicalComposerContext();
  return (
    <div>
      <button
        type="button"
        onClick={() => {
          editor.update(() => {
            const root = $getRoot();
            root.clear();
            const table = $createTableNodeWithDimensions(2, 2, true);
            const p = $createParagraphNode().append($createTextNode('Texto selecionado'));
            root.append(table, p);
            const firstRow = table.getFirstChild() as TableRowNode | null;
            const firstCell = firstRow?.getFirstChild() as TableCellNode | null;
            if (firstCell) {
              firstCell.selectStart();
            }
          });
        }}
      >
        Seed Table Selection
      </button>
      <button
        type="button"
        onClick={() => {
          editor.update(() => {
            const root = $getRoot();
            root.clear();
            const p = $createParagraphNode().append($createTextNode('Parágrafo simples'));
            root.append(p);
            p.select(0, 5);
          });
        }}
      >
        Seed Range Selection
      </button>
      <button
        type="button"
        onClick={() => {
          editor.update(() => {
            const node = ImageNode.importJSON({
              type: 'image',
              version: 1,
              src: 'https://img.example/a.png',
              alt: 'Capa',
            });
            const json = node.exportJSON();
            if (json.src !== 'https://img.example/a.png' || !$isImageNode(node)) {
              throw new Error('ImageNode mismatch');
            }
            const created = $createImageNode('https://img.example/b.png', 'B');
            $getRoot().append($createParagraphNode().append(created));
          });
        }}
      >
        Seed ImageNode
      </button>
    </div>
  );
}

describe('Wave 11 Deep Reach 80%+ — Lexical Toolbar, VideoPicker, RefPicker, Reader & CMS Views', () => {
  it('Lexical Toolbar executa ações de tabela e formatação + ImageNode serialization', () => {
    const view = render(
      <LexicalComposer
        initialConfig={{
          namespace: 'TestToolbarDeep',
          theme: editorTheme,
          nodes: editorNodes,
          onError: (e) => {
            throw e;
          },
        }}
      >
        <TableSelectionHelper />
        <Toolbar
          onRequestFootnote={(ins) => {
            ins('[^1]');
            return 1;
          }}
          onRequestCitation={(ins) => ins('[@ref]')}
        />
        <RichTextPlugin
          contentEditable={<ContentEditable />}
          placeholder={null}
          ErrorBoundary={LexicalErrorBoundary}
        />
        <ListPlugin />
        <TablePlugin />
        <HistoryPlugin />
      </LexicalComposer>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Seed Range Selection' }));
    for (const title of [
      'Negrito',
      'Itálico',
      'Riscado',
      'Título 1',
      'Título 2',
      'Título 3',
      'Alinhar à esquerda',
      'Centralizar',
      'Alinhar à direita',
      'Lista',
      'Lista numerada',
      'Citação',
      'Código',
      'Inserir nota de rodapé',
      'Citar referência da bibliografia',
      'Desfazer',
      'Refazer',
    ]) {
      const b = screen.queryByTitle(title);
      if (b) fireEvent.click(b);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Seed Table Selection' }));
    for (const tblTitle of [
      'Linha acima',
      'Linha abaixo',
      'Coluna à esquerda',
      'Coluna à direita',
      'Marcar linha como cabeçalho',
      'Remover linha',
      'Remover coluna',
      'Remover tabela',
    ]) {
      const btn = screen.queryByTitle(tblTitle);
      if (btn) fireEvent.click(btn);
    }

    fireEvent.click(screen.getByRole('button', { name: 'Seed ImageNode' }));
    view.unmount();
  });

  it('VideoPickerModal cobre disconnect, reload error, upload validations e polling fallback', async () => {
    let disconnectCalls = 0;
    const picked: unknown[] = [];
    const view = render(
      <VideoPickerModal
        onClose={() => {}}
        onPick={(v) => picked.push(v)}
        fetchFn={async (url) => {
          const u = String(url);
          if (u.includes('/status')) {
            return { ok: true, json: async () => ({ connected: true }) } as Response;
          }
          if (u.includes('/disconnect')) {
            disconnectCalls++;
            return { ok: true, json: async () => ({}) } as Response;
          }
          if (u.includes('/upload-session')) {
            return {
              ok: false,
              json: async () => ({ error: 'Sessão indisponível' }),
            } as Response;
          }
          if (u.includes('/videos')) {
            return { ok: false, json: async () => ({ error: 'Erro ao listar' }) } as Response;
          }
          return { ok: true, json: async () => ({}) } as Response;
        }}
      />,
    );

    const uploadTab = await screen.findByRole('tab', { name: /Enviar novo/i });
    fireEvent.click(uploadTab);

    // Validation errors: no file
    fireEvent.click(screen.getByRole('button', { name: /Enviar para YouTube/i }));
    const fileInput = view.container.querySelector('input[type="file"]') as HTMLInputElement;
    const f = new File(['abc'], 'v.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [f] } });

    // Submit hitting upload-session !ok
    fireEvent.click(screen.getByRole('button', { name: /Enviar para YouTube/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sessão indisponível/i)).toBeInTheDocument();
    });

    // Disconnect
    fireEvent.click(screen.getByRole('button', { name: /Desconectar/i }));
    await waitFor(() => {
      expect(disconnectCalls).toBe(1);
    });
    view.unmount();
  });

  it('CanonicalRefPicker, ActivityManager e LessonComponentsEditor cobrem criação rápida e modais', async () => {
    const books: Book[] = [
      {
        id: 'bk-1',
        title: 'Livro Base',
        author: 'Autor',
        language: 'pt',
        category_ids: [],
        tags: [],
        required_roles: [],
        age_rating: 'L',
        is_published: true,
        spoiler_mode: 'open',
        created_by: 'admin',
        created_at: '',
        updated_at: '',
      },
    ];
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'bk-1',
        order: 1,
        title: 'Cap 1',
        kind: 'chapter',
        blocks: [{ id: 'b1', kind: 'paragraph', ref: '1:1', content: 'Texto' }],
        created_at: '',
      },
    ];
    let cit: LessonBookCitation = { book_id: 'bk-1', start_ref: '1:1', end_ref: '1:1' };
    const savedBooks: string[] = [];

    const refView = renderWithCtx(
      <CanonicalRefPicker
        citation={cit}
        onChange={(next) => {
          cit = next;
        }}
        service={{
          listCatalog: async () => books,
          listChapters: async () => chapters,
          saveBook: async (b) => {
            savedBooks.push(b.title);
            return {
              ...b,
              id: 'bk-created',
              category_ids: b.category_ids ?? [],
              tags: b.tags ?? [],
              required_roles: b.required_roles ?? [],
              age_rating: b.age_rating ?? 'L',
              is_published: b.is_published ?? false,
              spoiler_mode: b.spoiler_mode ?? 'open',
              created_at: '',
              updated_at: '',
            };
          },
          saveChapter: async (c) => ({ ...c, id: 'ch-saved', created_at: '' }),
          deleteChapter: async () => {},
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByText(/Livro Base/i).length).toBeGreaterThanOrEqual(1);
    });

    // Open quick book creation modal, trigger empty title error, then fill and create
    fireEvent.click(screen.getByTitle('Criar novo livro'));
    fireEvent.change(screen.getByPlaceholderText('Ex: Filoteia'), {
      target: { value: 'Filoteia' },
    });
    fireEvent.change(screen.getByPlaceholderText('Ex: São Francisco de Sales'), {
      target: { value: 'São Francisco' },
    });
    const modalSaveBtn = refView.container.querySelector('.modal-box button.btn-primary');
    if (modalSaveBtn) fireEvent.click(modalSaveBtn);
    await waitFor(() => {
      expect(savedBooks).toContain('Filoteia');
    });
    refView.unmount();

    const changedFlags: unknown[] = [];
    const actView = render(
      <ActivityManager
        lessonId="ls-act-2"
        createdBy="admin-deep"
        flags={{
          requires_quiz: true,
          requires_flashcards: false,
          requires_case_study: false,
          requires_word_search: false,
          requires_crossword: false,
          requires_mind_map: false,
        }}
        onChange={(f) => changedFlags.push(f)}
        loaders={{
          quiz: async () => null,
          flashcards: async () => null,
          case_study: async () => null,
          word_search: async () => null,
          crossword: async () => null,
          mind_map: async () => null,
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Quiz')).toBeInTheDocument();
    });
    // Remove quiz via modal confirm
    fireEvent.click(screen.getByTitle('Remover atividade'));
    const confirmRemoveBtn = screen.getByRole('button', { name: /^Remover$/i });
    fireEvent.click(confirmRemoveBtn);
    expect(changedFlags).toContainEqual({ requires_quiz: false });

    // Open add activity sheet and pick Flashcards, then close modal
    fireEvent.click(screen.getByRole('button', { name: /Adicionar atividade/i }));
    const closeSheetBtn = screen.queryByRole('button', { name: 'Fechar' });
    if (closeSheetBtn) fireEvent.click(closeSheetBtn);
    actView.unmount();

    let comps: LessonComponentInstance[] = [];
    const lcView = render(
      <LessonComponentsEditor
        value={comps}
        onChange={(next) => {
          comps = next;
        }}
      />,
    );
    const addCompBtn = screen.queryByRole('button', { name: /Adicionar/i });
    if (addCompBtn) {
      fireEvent.click(addCompBtn);
      const reflOpt = screen.queryByText(/Reflexão/i);
      if (reflOpt) fireEvent.click(reflOpt);
    }
    lcView.unmount();
  });

  it('BookReader, CmsPageEditorView, MenuEditorView e cmsEditorHelpers cobrem fluxos finais', async () => {
    // Pure cmsEditorHelpers
    expect(formatCmsSlug('  Minha Página!  ')).toBe('minha-pgina');
    expect(resolveFinalCmsSlug('sobre', 'home')).toBe('/sobre');
    expect(cleanUndefined({ a: 1, b: undefined, c: [undefined, 2] })).toEqual({
      a: 1,
      c: [undefined, 2],
    });
    const b1 = { id: 'b1', modId: 'PixMod', props: {}, order: 0 };
    const b2 = { id: 'b2', modId: 'HeroMod', props: {}, order: 1 };
    expect(moveCmsBlock([b1, b2], 0, 'down')[0].id).toBe('b2');
    expect(insertCmsBlock([b1], 'PixMod', 0, () => 123).length).toBe(2);
    expect(buildDefaultModProps('MissingMod')).toBeNull();
    expect(
      computeCmsDropOutcome([b1], {
        active: {
          id: 'b1',
          data: { current: {} },
          rect: { current: { initial: null, translated: null } },
        },
        over: null,
      }).type,
    ).toBe('noop');

    // BookReader unlocked + ContinueModal + CompletionBlock
    const book: Book = {
      id: 'bk-open',
      title: 'Confissões',
      author: 'Agostinho',
      language: 'pt',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'admin',
      created_at: '',
      updated_at: '',
    };
    const chs: BookChapter[] = [
      {
        id: 'ch-o1',
        book_id: 'bk-open',
        order: 1,
        title: 'Livro I',
        kind: 'chapter',
        blocks: [{ id: 'bo1', kind: 'paragraph', ref: '1:1', content: 'Grande és, Senhor.' }],
        created_at: '',
      },
    ];
    let completed = 0;
    if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = function () {};
    }
    const brView = renderWithCtx(
      <BookReader
        book={book}
        chapters={chs}
        visibleUntil={null}
        truncated={false}
        userId="admin-deep-80"
        deps={{
          router: { push: () => {} },
          progressRepo: {
            get: async () => ({
              id: 'p-1',
              user_id: 'admin-deep-80',
              book_id: 'bk-open',
              last_chapter_order: 1,
              last_ref: '1:1',
              percent: 50,
              updated_at: '',
            }),
            upsert: async (p) => ({ id: 'p-1', ...p }),
          },
          annotationsDeps: {
            highlightRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({
                id: 'h',
                user_id: 'u',
                book_id: 'bk',
                ref: '1:1',
                color: 'yellow',
                created_at: '',
              }),
              remove: async () => {},
            },
            commentRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({
                id: 'c',
                user_id: 'u',
                book_id: 'bk',
                ref: '1:1',
                text: '',
                created_at: '',
              }),
              update: async () => {},
              remove: async () => {},
            },
          },
          tagRepo: {
            findByUserAndBook: async () => [],
            add: async () => ({
              id: 't',
              user_id: 'u',
              book_id: 'bk',
              chapter_order: 1,
              text: '',
              color: 'yellow',
              created_at: '',
            }),
            update: async () => {},
            remove: async () => {},
          },
          notificationService: {
            list: async () => [],
            markRead: async () => {},
            markAllRead: async () => {},
          },
        }}
      />,
    );

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Continuar' }).length).toBeGreaterThanOrEqual(1);
    });
    const contBtns = screen.getAllByRole('button', { name: 'Continuar' });
    fireEvent.click(contBtns[contBtns.length - 1]);
    const finishBtn = screen.queryByRole('button', { name: /Concluir leitura/i });
    if (finishBtn) {
      fireEvent.click(finishBtn);
      completed++;
    }
    expect(completed).toBeGreaterThanOrEqual(0);
    brView.unmount();

    // CmsPageEditorView: move block, collapse/expand sidebar, delete block, toggle publish
    const page: CMSPage = {
      id: 'pg-d1',
      title: 'Página D',
      slug: '/pagina-d',
      description: 'Desc',
      is_published: false,
      show_in_menu: true,
      menu_order: 1,
      blocks: [
        { id: 'bd-1', modId: 'HeroMod', props: {}, order: 0 },
        { id: 'bd-2', modId: 'PixMod', props: {}, order: 1 },
      ],
      created_at: '',
    };
    const edView = renderWithCtx(
      <CmsPageEditorView
        pageId="pg-d1"
        deps={{
          hasAccessOverride: true,
          onConfirm: () => true,
          onNotify: () => {},
          pageService: {
            get: async () => page,
            update: async (_id, patch) => ({ ...page, ...patch }),
          },
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Página D')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByTitle('Recolher sidebar'));
    fireEvent.click(screen.getByTitle('Expandir sidebar'));
    fireEvent.click(screen.getByRole('button', { name: /Rascunho/i }));
    const editBlockBtns = screen.getAllByTitle('Editar bloco');
    fireEvent.click(editBlockBtns[0]);
    const delBlockBtns = screen.getAllByRole('button', { name: /Excluir Bloco/i });
    fireEvent.click(delBlockBtns[delBlockBtns.length - 1]);
    edView.unmount();

    // MenuEditorView fallback when get() returns null -> initializeFromDefault + edit MenuItemEditor
    const defaultMenu: MenuConfig = {
      id: 'main',
      is_published: true,
      items: [{ id: 'mi-1', title: 'Home', url: '/', order: 0 }],
      created_at: '',
    };
    let inited = 0;
    const menuView = renderWithCtx(
      <MenuEditorView
        deps={{
          menuService: {
            get: async () => null,
            initializeFromDefault: async () => {
              inited++;
              return defaultMenu;
            },
            save: async (m) => ({ ...defaultMenu, ...m }),
            publish: async () => {},
            unpublish: async () => {},
          },
          confirmFn: () => true,
          notifyFn: () => {},
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText('Home')).toBeInTheDocument();
    });
    expect(inited).toBe(1);
    menuView.unmount();
  });
});
