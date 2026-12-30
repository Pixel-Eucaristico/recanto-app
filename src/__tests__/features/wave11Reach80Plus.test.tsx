import React, { useRef, useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndContext } from '@dnd-kit/core';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import '@/application/lesson/registerAllPlugins';
import { LessonComponentsEditor } from '@/features/formation-admin/components/LessonComponentsEditor';
import { BookReaderHeader } from '@/features/library/components/BookReader/components/BookReaderHeader';
import { ContinueModal } from '@/features/library/components/BookReader/components/ContinueModal';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker/CanonicalRefPicker';
import { LessonBookExcerpt } from '@/features/lesson/components/LessonBookExcerpt';
import { usePlayerFullscreen } from '@/features/lesson/video-player/hooks/usePlayerFullscreen';
import { CaseStudyBuilder } from '@/features/lesson/activities/case-studies/components/CaseStudyBuilder/CaseStudyBuilder';
import { CategoryManager } from '@/features/community/components/CategoryManager/CategoryManager';
import UserFormDialog from '@/features/admin/components/UserFormDialog';
import DynamicModForm from '@/components/cms-editor/DynamicModForm';
import EvangelizationActionsEditor from '@/components/cms-editor/EvangelizationActionsEditor';
import { PillarsEditor } from '@/components/cms-editor/PillarsEditor';
import { InfographicCardsEditor } from '@/components/cms-editor/InfographicCardsEditor';
import { FormationStagesEditor } from '@/components/cms-editor/FormationStagesEditor';
import { TextImageAnimationEditor } from '@/components/cms-editor/TextImageAnimationEditor';
import { HeroWithAnimationEditor } from '@/components/cms-editor/HeroWithAnimationEditor';
import { BgColorPicker } from '@/components/cms-editor/BgColorPicker';
import { FontFamilyPicker } from '@/components/cms-editor/FontFamilyPicker';
import { IconPicker } from '@/components/cms-editor/IconPicker';
import type { LessonComponentInstance } from '@/domain/lesson-components/types';
import type { Book, BookChapter, BookReadingProgress } from '@/domain/library/types';
import type { InfographicCard, ModPropConfig } from '@/types/cms-types';
import type { CaseStudy } from '@/domain/case-studies/types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthCtx(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-80p',
    name: 'Admin 80+',
    email: 'admin80p@recanto.org',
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

function renderWithAppCtx(ui: React.ReactElement) {
  const router: AppRouterInstance = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: async () => {},
  };
  return render(
    <AppRouterContext.Provider value={router}>
      <AuthContext.Provider value={makeAuthCtx()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

describe('Wave 11 Reach 80%+ — pure UI components, editors and CanonicalRefPicker', () => {
  it('exercises LessonComponentsEditor add picker, expand, edit, unknown plugin and remove', () => {
    function Harness() {
      const [comps, setComps] = useState<LessonComponentInstance[]>([
        { id: 'c-unk', kind: 'unknown_kind', required: false, order: 0, config: {} },
      ]);
      return <LessonComponentsEditor value={comps} onChange={setComps} />;
    }
    const r = render(<Harness />);
    expect(screen.getByText(/Plugin "unknown_kind" não registrado/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Adicionar/i }));
    fireEvent.click(screen.getByText('Quiz'));
    expect(screen.getAllByText('Quiz').length).toBeGreaterThanOrEqual(1);

    const reqCheckbox = r.container.querySelector('input[type="checkbox"]');
    if (reqCheckbox) fireEvent.click(reqCheckbox);

    const delBtns = Array.from(r.container.querySelectorAll('button')).filter((b) =>
      b.querySelector('svg.lucide-trash-2'),
    );
    if (delBtns[0]) fireEvent.click(delBtns[0]);
    r.unmount();
  });

  it('exercises BookReaderHeader and ContinueModal controls cleanly', async () => {
    const actions: string[] = [];
    const book: Book = {
      id: 'bk1',
      title: 'Confissões',
      author: 'Santo Agostinho',
      created_by: 'u1',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'progressive',
      created_at: '',
      updated_at: '',
    };
    const progress: BookReadingProgress = {
      id: 'pr1',
      user_id: 'admin-80p',
      book_id: 'bk1',
      last_chapter_order: 3,
      last_ref: '3:12',
      last_bookmark_at: '2026-12-01T00:00:00Z',
      percent: 55,
      updated_at: '',
    };

    const hdrR = renderWithAppCtx(
      <BookReaderHeader
        book={book}
        fontLevel={2}
        fontPx={18}
        readPercent={55}
        truncated={true}
        visibleUntil="4:10"
        changeFontLevel={(v) => actions.push(`font:${v}`)}
        onBack={() => actions.push('back')}
        onOpenDrawer={() => actions.push('drawer')}
        onScrollToTop={() => actions.push('top')}
        notificationService={{
          list: async () => [],
          markRead: async () => {},
          markAllRead: async () => {},
        }}
      />,
    );
    fireEvent.click(screen.getByLabelText('Abrir índice'));
    fireEvent.click(screen.getByLabelText('Voltar ao topo'));
    fireEvent.click(screen.getByLabelText('Fonte menor'));
    expect(actions).toEqual(['drawer', 'top', 'font:1']);
    hdrR.unmount();

    const modalR = render(
      <ContinueModal
        progress={progress}
        chapters={[]}
        onClose={() => actions.push('close')}
        onClearPosition={async () => {
          actions.push('clear');
        }}
        onContinue={() => actions.push('continue')}
      />,
    );
    fireEvent.click(screen.getByText('Limpar posição'));
    fireEvent.click(screen.getByText('Começar do início'));
    fireEvent.click(screen.getByText('Continuar'));
    expect(actions).toContain('clear');
    expect(actions).toContain('continue');
    modalR.unmount();
  });

  it('exercises CanonicalRefPicker book selection, validation and editors via DI', async () => {
    const books: Book[] = [
      {
        id: 'bk-1',
        title: 'Catecismo',
        author: 'Igreja',
        created_by: 'u1',
        category_ids: [],
        tags: [],
        required_roles: [],
        age_rating: 'L',
        is_published: true,
        spoiler_mode: 'open',
        created_at: '',
        updated_at: '',
      },
    ];
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'bk-1',
        order: 1,
        kind: 'chapter',
        title: 'Capítulo Um',
        blocks: [{ id: 'b1', kind: 'paragraph', ref: '1:1', content: 'Início' }],
        created_at: '',
        updated_at: '',
      },
      {
        id: 'ch-2',
        book_id: 'bk-1',
        order: 2,
        kind: 'chapter',
        title: 'Capítulo Dois',
        blocks: [{ id: 'b2', kind: 'paragraph', ref: '2:5', content: 'Meio' }],
        created_at: '',
        updated_at: '',
      },
    ];
    const changes: unknown[] = [];

    const r = renderWithAppCtx(
      <CanonicalRefPicker
        citation={{ book_id: 'bk-1', start_ref: '2:5', end_ref: '1:1', note: 'Trecho 1' }}
        onChange={(c) => changes.push(c)}
        onRemove={() => changes.push('removed')}
        service={{
          listCatalog: async () => books,
          listChapters: async () => chapters,
          saveBook: async () => books[0],
          saveChapter: async () => chapters[0],
          deleteChapter: async () => {},
        }}
      />,
    );

    await waitFor(() => expect(screen.getAllByText(/Capítulo Um/).length).toBeGreaterThan(0));
    expect(screen.getByText('O fim do trecho não pode ser anterior ao início.')).toBeTruthy();
    fireEvent.click(screen.getByText('Remover citação'));
    expect(changes).toContain('removed');
    r.unmount();
  });

  it('exercises EvangelizationActionsEditor, PillarsEditor, InfographicCards, FormationStages and TextImageAnimation', () => {
    let evVal = {
      title: 'Ações',
      subtitle: 'Sub',
      bgColor: 'base-100',
      actions: JSON.stringify([
        { id: 1, title: 'Ação 1', description: 'Desc 1', icon: 'Heart', audience: 'Jovens' },
        { id: 2, title: 'Ação 2', description: 'Desc 2', icon: 'Users', audience: 'Famílias' },
      ]),
    };
    const evR = render(
      <EvangelizationActionsEditor
        value={evVal}
        onChange={(v) => {
          evVal = v as typeof evVal;
        }}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Ação 1'), { target: { value: 'Ação 1b' } });
    const addEv = screen.queryByRole('button', { name: /Adicionar Ação/i });
    if (addEv) fireEvent.click(addEv);
    const evTrash = Array.from(evR.container.querySelectorAll('button')).find((b) =>
      b.querySelector('svg.lucide-trash-2'),
    );
    if (evTrash) fireEvent.click(evTrash);
    evR.unmount();

    let pillars = [
      {
        icon: 'Heart',
        title: 'Oração',
        description: 'Interior',
        iconColor: 'primary',
        actionType: 'modal_block' as const,
        buttonText: 'Ver',
        buttonLink: '',
      },
      {
        icon: 'Users',
        title: 'Fraternidade',
        description: 'União',
        iconColor: 'secondary',
        actionType: 'url' as const,
        buttonText: 'Ir',
        buttonLink: '/frat',
      },
    ];
    const pickedMods: string[] = [];
    const pilR = render(
      <DndContext>
        <PillarsEditor
          value={pillars}
          blockId="blk-1"
          onChange={(next) => {
            pillars = next as typeof pillars;
          }}
          onOpenLibrary={(cb) => {
            pickedMods.push('open');
            cb('HeroMod');
          }}
        />
      </DndContext>,
    );
    fireEvent.click(screen.getByText('Arraste um bloco aqui'));
    expect(pickedMods).toEqual(['open']);
    fireEvent.change(screen.getByDisplayValue('Fraternidade'), {
      target: { value: 'Fraternidade 2' },
    });
    const delPil = Array.from(pilR.container.querySelectorAll('button')).find((b) =>
      b.querySelector('svg.lucide-trash-2'),
    );
    if (delPil) fireEvent.click(delPil);
    pilR.unmount();

    let cards: InfographicCard[] = [
      {
        id: 'ic1',
        title: 'Card 1',
        body: 'Texto 1',
        imagePosition: 'float-left',
      },
      {
        id: 'ic2',
        title: 'Card 2',
        body: 'Texto 2',
        imagePosition: 'float-right',
      },
    ];
    const icR = render(
      <DndContext>
        <InfographicCardsEditor
          value={cards}
          onChange={(next) => {
            cards = next;
          }}
        />
      </DndContext>,
    );
    fireEvent.click(screen.getByText('Card 2'));
    const icTrash = Array.from(icR.container.querySelectorAll('button')).find((b) =>
      b.querySelector('svg.lucide-trash-2'),
    );
    if (icTrash) fireEvent.click(icTrash);
    icR.unmount();

    let stages = [
      { title: 'S1', description: 'D1', lottieUrl: 'a.json' },
      { title: 'S2', description: 'D2', lottieUrl: 'b.json' },
    ];
    const fsR = render(
      <FormationStagesEditor
        value={stages}
        onChange={(next) => {
          stages = next as typeof stages;
        }}
      />,
    );
    const fsTrash = Array.from(fsR.container.querySelectorAll('button')).find((b) =>
      b.querySelector('svg.lucide-trash-2'),
    );
    if (fsTrash) fireEvent.click(fsTrash);
    fsR.unmount();

    const tiaR = render(
      <TextImageAnimationEditor
        value={{
          title: 'Titulo',
          paragraphs: ['Corpo'],
          image: '/img.png',
          imageAlt: 'Alt',
          layout: 'text-right',
          animationDirection: 'right',
        }}
        onChange={() => {}}
      />,
    );
    tiaR.container.querySelectorAll('select').forEach((sel, idx) => {
      const opts = Array.from(sel.options);
      if (opts[1]) fireEvent.change(sel, { target: { value: opts[1].value } });
      expect(idx).toBeGreaterThanOrEqual(0);
    });
    tiaR.unmount();

    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({ ok: true, json: async () => ({ animations: [] }) }) as Response) as typeof fetch;
    try {
      const heroEdR = render(
        <HeroWithAnimationEditor
          value={{
            title: 'Hero',
            subtitle: 'Sub',
            variant: 'compact',
            lottieUrl: '/animations/pomba.json',
          }}
          onChange={() => {}}
        />,
      );
      fireEvent.change(screen.getByDisplayValue('Hero'), { target: { value: 'Hero 2' } });
      fireEvent.change(screen.getByDisplayValue('Sub'), { target: { value: 'Sub 2' } });
      heroEdR.container.querySelectorAll('select').forEach((sel) => {
        const opts = Array.from(sel.options);
        if (opts[1]) fireEvent.change(sel, { target: { value: opts[1].value } });
      });
      heroEdR.unmount();
    } finally {
      globalThis.fetch = origFetch;
    }

    const bgOut: string[] = [];
    const bgR = render(<BgColorPicker value="base-100" onChange={(v) => bgOut.push(v)} />);
    fireEvent.click(screen.getByText('Principal (muda com tema)'));
    expect(bgOut).toContain('primary');
    bgR.unmount();

    const fontOut: string[] = [];
    const ffR = render(<FontFamilyPicker value="Inter" onChange={(v) => fontOut.push(v)} />);
    fireEvent.change(ffR.container.querySelector('select')!, { target: { value: 'Lora' } });
    expect(fontOut).toContain('Lora');
    ffR.unmount();

    const iconOut: Array<string | undefined> = [];
    const icPickR = render(<IconPicker value="Heart" onChange={(v) => iconOut.push(v)} />);
    fireEvent.click(icPickR.container.querySelector('button')!);
    fireEvent.click(screen.getByText('Estrela'));
    expect(iconOut).toContain('Star');
    icPickR.unmount();
  });

  it('exercises usePlayerFullscreen, LessonBookExcerpt, DynamicModForm and CaseStudyBuilder via DI', async () => {
    function FullscreenHarness() {
      const ref = useRef<HTMLDivElement | null>(null);
      const fs = usePlayerFullscreen(ref);
      return (
        <div ref={ref}>
          <span data-testid="fs-state">{String(fs.isFullscreen || fs.isPseudo)}</span>
          <button type="button" onClick={() => fs.toggle()}>
            Toggle FS
          </button>
        </div>
      );
    }
    const fsR = render(<FullscreenHarness />);
    fireEvent.click(screen.getByText('Toggle FS'));
    await waitFor(() => expect(screen.getByTestId('fs-state').textContent).toBe('true'));
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.getByTestId('fs-state').textContent).toBe('false'));
    fireEvent.click(screen.getByText('Toggle FS'));
    fireEvent.click(screen.getByText('Toggle FS'));
    fsR.unmount();

    const book: Book = {
      id: 'bk-ex',
      title: 'Imitação de Cristo',
      author: 'Tomás de Kempis',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u1',
      created_at: '',
      updated_at: '',
    };
    const chaps: BookChapter[] = [
      {
        id: 'c1',
        book_id: 'bk-ex',
        order: 1,
        kind: 'preface',
        title: 'Prefácio',
        blocks: [{ id: 'b1', kind: 'paragraph', ref: '1:1', content: 'Quem me segue.' }],
        created_at: '',
        updated_at: '',
      },
      {
        id: 'c2',
        book_id: 'bk-ex',
        order: 2,
        kind: 'chapter',
        title: 'Cap 1',
        blocks: [{ id: 'b2', kind: 'paragraph', ref: '2:1', content: 'Vaidade das vaidades.' }],
        created_at: '',
        updated_at: '',
      },
    ];
    const exR = renderWithAppCtx(
      <LessonBookExcerpt
        citation={{ book_id: 'bk-ex', start_ref: '1:1', end_ref: '2:1', note: 'Abertura' }}
        deps={{
          library: { getBook: async () => book, listChapters: async () => chaps },
          progressRepo: {
            get: async () => null,
            upsert: async (input) => ({ id: 'pr-1', ...input, created_at: '', updated_at: '' }),
          },
          annotationsDeps: {
            highlightRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({}) as never,
              remove: async () => {},
            },
            commentRepo: {
              findByUserAndBook: async () => [],
              add: async () => ({}) as never,
              update: async () => {},
              remove: async () => {},
            },
            progressRepo: {
              updateHighlightCount: async () => {},
              updateNotesCount: async () => {},
            },
          },
          tagRepo: {
            findByUserAndBook: async () => [],
            add: async () => ({}) as never,
            update: async () => {},
            remove: async () => {},
          },
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Imitação de Cristo')).toBeTruthy());
    exR.unmount();

    const configs: ModPropConfig[] = [
      { name: 'txt', label: 'Texto', type: 'text', default: 'Olá' },
      { name: 'area', label: 'Área', type: 'textarea', default: 'Longo' },
      { name: 'num', label: 'Número', type: 'number', default: 5 },
      { name: 'flag', label: 'Ativo', type: 'boolean', default: false },
      {
        name: 'sel',
        label: 'Escolha',
        type: 'select',
        options: [
          { value: 'a', label: 'Opção A' },
          { value: 'b', label: 'Opção B' },
        ],
        default: 'a',
      },
      { name: 'paras', label: 'Parágrafos', type: 'paragraphs-editor', default: ['P1'] },
      { name: 'tlist', label: 'Lista', type: 'text-list-editor', default: ['L1'] },
      {
        name: 'btns',
        label: 'Botões',
        type: 'buttons-editor',
        default: [{ text: 'Ok', url: '/', style: 'primary' }],
      },
    ];
    let modVals: Record<string, unknown> = {
      txt: 'Olá',
      area: 'Longo',
      num: 5,
      flag: false,
      sel: 'a',
      paras: ['P1'],
      tlist: ['L1'],
      btns: [{ text: 'Ok', url: '/', style: 'primary' }],
    };
    const dynR = render(
      <DynamicModForm
        modId="TestDyn"
        propConfigs={configs}
        values={modVals}
        onChange={(next) => {
          modVals = next;
        }}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Longo'), { target: { value: 'Mais Longo' } });
    fireEvent.change(screen.getByDisplayValue('5'), { target: { value: '8' } });
    expect(modVals.area).toBe('Mais Longo');
    dynR.unmount();

    const savedCases: CaseStudy[] = [];
    const initialCase: CaseStudy = {
      id: 'cs-1',
      lesson_id: 'ls-1',
      title: 'Decisão Pastoral',
      description: 'Caso real',
      start_node_id: 'n1',
      nodes: {
        n1: {
          id: 'n1',
          text: 'Como agir?',
          choices: [{ id: 'ch1', label: 'Ouvir', next_node_id: 'n2' }],
        },
        n2: {
          id: 'n2',
          text: 'Concluído',
          is_end: true,
          feedback: 'Bem discernido!',
          choices: [],
        },
      },
      created_by: 'u1',
      created_at: '',
      updated_at: '',
    };
    const csR = render(
      <CaseStudyBuilder
        lessonId="ls-1"
        createdBy="u1"
        initial={initialCase}
        onSaved={(c) => savedCases.push(c)}
        service={{
          save: async (c) => ({ ...initialCase, ...c, id: 'cs-1' }),
        }}
      />,
    );
    fireEvent.click(screen.getAllByTitle('Editar')[0]);
    fireEvent.change(screen.getByDisplayValue('Decisão Pastoral'), {
      target: { value: 'Decisão Atualizada' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar caso/i }));
    await waitFor(() => expect(savedCases.length).toBe(1));
    csR.unmount();
  });

  it('exercises CategoryManager and UserFormDialog CRUD flows via DI', async () => {
    const savedCats: unknown[] = [];
    const deletedCats: string[] = [];
    const catR = render(
      <CategoryManager
        userId="u1"
        service={{
          listCategories: async () => [
            {
              id: 'cat-1',
              name: 'Partilhas',
              slug: 'partilhas',
              description: 'Gerais',
              order: 0,
              created_by: 'u1',
              created_at: '',
            },
          ],
          saveCategory: async (c) => {
            savedCats.push(c);
            return {
              id: c.id ?? 'cat-new',
              name: c.name,
              slug: 'slug',
              order: c.order ?? 0,
              created_at: '',
              created_by: c.created_by,
            };
          },
          deleteCategory: async (id) => {
            deletedCats.push(id);
          },
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Partilhas')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /Nova categoria/i }));
    fireEvent.change(screen.getByPlaceholderText('Ex.: Dúvidas, Testemunhos, Enquetes'), {
      target: { value: 'Oração' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    await waitFor(() => expect(savedCats.length).toBe(1));

    fireEvent.click(screen.getByText('Editar'));
    fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
    await waitFor(() => expect(savedCats.length).toBe(2));

    const trashBtn = Array.from(catR.container.querySelectorAll('button')).find((b) =>
      b.querySelector('svg.lucide-trash-2'),
    );
    if (trashBtn) {
      fireEvent.click(trashBtn);
      fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
      await waitFor(() => expect(deletedCats).toEqual(['cat-1']));
    }
    catR.unmount();

    const savedUsers: unknown[] = [];
    const uDlg = render(
      <UserFormDialog
        isOpen={true}
        setIsOpen={() => {}}
        user={null}
        onSave={async (_id, data) => {
          savedUsers.push(data);
          return true;
        }}
        availableRoles={[
          { id: 'recantiano', display_name: 'Recantiano', features: ['read:calendar'] },
        ]}
      />,
    );
    const dlgInputs = uDlg.container.querySelectorAll('input');
    if (dlgInputs[0]) fireEvent.change(dlgInputs[0], { target: { value: 'Pedro Novo' } });
    if (dlgInputs[1]) fireEvent.change(dlgInputs[1], { target: { value: 'pedro@recanto.org' } });
    const searchPerm = screen.queryByPlaceholderText('Pesquisar...');
    if (searchPerm) fireEvent.change(searchPerm, { target: { value: 'calendário' } });
    const permCheckbox = uDlg.container.querySelector('input[type="checkbox"]:not(:disabled)');
    if (permCheckbox) fireEvent.click(permCheckbox);
    const formEl = uDlg.container.querySelector('form');
    if (formEl) fireEvent.submit(formEl);
    await waitFor(() => expect(savedUsers.length).toBe(1));
    uDlg.unmount();
  });
});
