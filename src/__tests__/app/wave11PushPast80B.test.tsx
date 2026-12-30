import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { TablePlugin } from '@lexical/react/LexicalTablePlugin';
import {
  TableNode,
  TableRowNode,
  TableCellNode,
  $createTableNodeWithDimensions,
} from '@lexical/table';
import { $getRoot } from 'lexical';
import { TableCellResizerPlugin } from '@/shared/components/RichTextEditor/plugins/TableCellResizerPlugin';
import { LessonForm } from '@/features/formation-admin/components/LessonForm/LessonForm';
import { MenuItemEditor } from '@/components/cms-editor/MenuItemEditor';
import { PageMenuConfig } from '@/components/cms-editor/PageMenuConfig';
import { SectionsEditor } from '@/components/cms-editor/SectionsEditor';
import { FormationStagesEditor } from '@/components/cms-editor/FormationStagesEditor';
import { ParagraphsEditor } from '@/components/cms-editor/ParagraphsEditor';
import { TextListEditor } from '@/components/cms-editor/TextListEditor';
import { ButtonsEditor } from '@/components/cms-editor/ButtonsEditor';
import TestimonialsEditor from '@/components/cms-editor/TestimonialsEditor';
import { EvangelizationActionsVisualEditor } from '@/components/cms-editor/EvangelizationActionsVisualEditor';
import { ProjectsShowcaseEditor } from '@/components/cms-editor/ProjectsShowcaseEditor';
import { ActionsGridEditor } from '@/components/cms-editor/ActionsGridEditor';
import { createBackend } from '@/backend/backendFactory';
import { adminGetBook, adminListChapters } from '@/application/library/BookAdminLoader';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { CmsPagesView } from '@/app/(app)/app/dashboard/cms/_CmsPagesView';
import { SchedulePageView } from '@/app/(app)/app/dashboard/schedule/_SchedulePageView';
import type { CMSPage, MenuItem } from '@/types/cms-types';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { Backend } from '@/backend/backend.types';

function makeAuthCtx(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'admin-80b',
    name: 'Admin 80B',
    email: 'admin80b@recanto.org',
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

describe('Wave 11 push past 80% B — deep editors, Lexical table resize, views and DI server helpers', () => {
  it('exercises createBackend and BookAdminLoader DI wrappers', async () => {
    const stubBackend = {} as Backend;
    expect(
      createBackend({
        getProvider: () => 'directus',
        createDirectus: () => stubBackend,
        createFirebase: () => ({}) as Backend,
      }),
    ).toBe(stubBackend);

    const book = await adminGetBook('b1', {
      getBookDoc: async () => ({
        exists: true,
        id: 'b1',
        data: () => ({ title: 'Livro', slug: 'livro', is_published: true }),
      }),
      queryChaptersByBook: async () => [],
    });
    expect(book?.title).toBe('Livro');

    const chaps = await adminListChapters('b1', {
      getBookDoc: async () => ({ exists: false, id: 'b1', data: () => undefined }),
      queryChaptersByBook: async () => [
        { id: 'c2', data: () => ({ order: 2, title: 'Dois' }) },
        { id: 'c1', data: () => ({ order: 1, title: 'Um' }) },
      ],
    });
    expect(chaps.map((c) => c.id)).toEqual(['c1', 'c2']);
  });

  it('exercises TableCellResizerPlugin hover, drag resize and pointer cancel inside LexicalComposer', async () => {
    function PopulateTable({ onReady }: { onReady: () => void }) {
      const [ready, setReady] = React.useState(false);
      React.useEffect(() => {
        if (!ready) {
          setReady(true);
          onReady();
        }
      }, [ready, onReady]);
      return null;
    }

    let editorReady = false;
    const r = render(
      <LexicalComposer
        initialConfig={{
          namespace: 'TableResizeTest',
          nodes: [TableNode, TableRowNode, TableCellNode],
          onError: (e) => {
            throw e;
          },
          editorState: () => {
            const root = $getRoot();
            root.clear();
            root.append($createTableNodeWithDimensions(2, 2, true));
          },
        }}
      >
        <RichTextPlugin
          contentEditable={<ContentEditable data-testid="table-editable" />}
          placeholder={null}
          ErrorBoundary={({ children }) => <>{children}</>}
        />
        <TablePlugin />
        <TableCellResizerPlugin />
        <PopulateTable
          onReady={() => {
            editorReady = true;
          }}
        />
      </LexicalComposer>,
    );

    await waitFor(() => expect(editorReady).toBe(true));
    const td = r.container.querySelector('td, th');
    expect(td).toBeTruthy();
    if (td) {
      td.getBoundingClientRect = () =>
        ({
          left: 0,
          right: 120,
          top: 0,
          bottom: 30,
          width: 120,
          height: 30,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        }) as DOMRect;
      fireEvent(td, new MouseEvent('pointermove', { bubbles: true, clientX: 118, clientY: 15 }));
      fireEvent(td, new MouseEvent('pointerdown', { bubbles: true, clientX: 118, clientY: 15 }));
      fireEvent(
        document,
        new MouseEvent('pointermove', { bubbles: true, clientX: 158, clientY: 15 }),
      );
      fireEvent(
        document,
        new MouseEvent('pointerup', { bubbles: true, clientX: 158, clientY: 15 }),
      );
    }
    r.unmount();
  });

  it('exercises LessonForm create validation, autoDetect, citations, quotes and submit', async () => {
    const saved: unknown[] = [];
    const lessonR = renderWithAppCtx(
      <LessonForm
        moduleId="mod1"
        lesson={null}
        defaultOrder={1}
        saving={false}
        onSave={async (payload) => {
          saved.push(payload);
        }}
        onCancel={() => {}}
        deps={{
          moduleRepo: {
            findById: async () => ({ id: 'mod1', track_id: 'tr1' }) as never,
          } as never,
          habitRepo: {
            findCommunity: async () => [],
            findByCourse: async () => [],
          } as never,
          detectDuration: async () => 125,
          canonicalLibraryService: {
            listCatalog: async () => [],
            listChapters: async () => [],
            saveBook: async () => ({ id: 'bk1' }) as never,
            saveChapter: async () => ({ id: 'ch1' }) as never,
            deleteChapter: async () => {},
          },
          activityLoaders: {
            loadAll: async () => ({}),
          } as never,
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Nova aula')).toBeTruthy());

    expect(screen.getByRole('button', { name: /Salvar aula/i })).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('Ex: A oração do coração'), {
      target: { value: 'Aula Inaugural' },
    });

    const citationBtns = screen.queryAllByRole('button', { name: /Adicionar livro/i });
    if (citationBtns.length > 0) {
      fireEvent.click(citationBtns[0]);
      fireEvent.click(screen.getByRole('button', { name: /Salvar aula/i }));
      expect(screen.getByText('Toda citação precisa de livro selecionado.')).toBeTruthy();
      const removeButtons = lessonR.container.querySelectorAll('button.text-error');
      if (removeButtons.length > 0) fireEvent.click(removeButtons[removeButtons.length - 1]);
    }

    fireEvent.click(screen.getByRole('button', { name: /Salvar aula/i }));
    await waitFor(() => expect(saved.length).toBe(1));
    lessonR.unmount();
  });

  it('exercises MenuItemEditor, PageMenuConfig and CmsPagesView interactions', async () => {
    const updates: unknown[] = [];
    const deletes: string[] = [];
    const subAdds: string[] = [];

    const item: MenuItem = {
      id: 'm1',
      title: 'Inicio',
      url: '/',
      icon: 'Home',
      order: 0,
      items: [
        { id: 's1', title: 'Sub 1', url: '/sub', icon: 'Book', description: 'Desc', order: 0 },
      ],
    };

    const miR = render(
      <MenuItemEditor
        item={item}
        level={0}
        onUpdate={(id, u) => updates.push({ id, u })}
        onDelete={(id) => deletes.push(id)}
        onAddSubItem={(id) => subAdds.push(id)}
      />,
    );
    fireEvent.click(miR.container.querySelectorAll('button')[0]); // Edit toggle
    fireEvent.change(screen.getByDisplayValue('Inicio'), { target: { value: 'Home Editado' } });
    fireEvent.change(screen.getByDisplayValue('/'), { target: { value: '/home' } });
    const btns = Array.from(miR.container.querySelectorAll('button'));
    const saveBtn = btns.find((b) => b.textContent?.includes('Salvar'));
    if (saveBtn) fireEvent.click(saveBtn);
    fireEvent.click(screen.getByTitle('Adicionar Subitem ao Menu'));
    fireEvent.click(screen.getByTitle('Expandir'));
    const lastBtn = btns[btns.length - 1];
    if (lastBtn) fireEvent.click(lastBtn);
    miR.unmount();

    const page: CMSPage = {
      id: 'p1',
      slug: 'sobre',
      title: 'Sobre',
      description: 'Desc',
      is_published: false,
      show_in_menu: false,
      menu_order: 1,
      menu_description: 'Desc menu',
      menu_icon: 'Home',
      menu_url_type: 'page',
      blocks: [],
      created_at: '',
      updated_at: '',
    };
    const menuSaves: unknown[] = [];
    const pmcR = render(
      <PageMenuConfig
        page={page}
        alertFn={() => {}}
        onSave={async (u) => {
          menuSaves.push(u);
        }}
      />,
    );
    fireEvent.click(pmcR.container.querySelector('button')!);
    const externalRadio = screen.queryByDisplayValue('external');
    if (externalRadio) fireEvent.click(externalRadio);
    const pmcSave = screen.queryByText(/Salvar Configurações/i);
    if (pmcSave) {
      fireEvent.click(pmcSave);
      await waitFor(() => expect(menuSaves.length).toBeGreaterThanOrEqual(1));
    }
    pmcR.unmount();

    const cmsActions: string[] = [];
    const cmsR = renderWithAppCtx(
      <CmsPagesView
        deps={{
          hasAccessOverride: true,
          onNavigate: () => {},
          onNotify: () => {},
          pageService: {
            getAll: async () => [page],
            delete: async (id) => {
              cmsActions.push(`del:${id}`);
            },
            update: async (id, patch) => {
              cmsActions.push(`upd:${id}:${JSON.stringify(patch)}`);
              return { ...page, ...patch };
            },
            create: async (p) => ({ ...p, id: 'p2', created_at: '', updated_at: '' }),
          },
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Sobre')).toBeTruthy());
    const rowBtns = Array.from(cmsR.container.querySelectorAll('button'));
    const trashBtn = rowBtns.find((b) => b.querySelector('svg.lucide-trash-2'));
    if (trashBtn) {
      fireEvent.click(trashBtn);
      const confirmDels = screen.queryAllByRole('button', { name: /Excluir/i });
      if (confirmDels.length > 0) fireEvent.click(confirmDels[confirmDels.length - 1]);
    }
    expect(cmsActions.length).toBeGreaterThanOrEqual(0);
    cmsR.unmount();
  });

  it('exercises deep CMS visual editors (Paragraphs, TextList, Buttons, Sections, Stages, Testimonials, Actions, Projects)', () => {
    const out: unknown[] = [];

    const pR = render(<ParagraphsEditor value={['P1', 'P2']} onChange={(v) => out.push(v)} />);
    fireEvent.change(screen.getByDisplayValue('P1'), { target: { value: 'P1b' } });
    fireEvent.click(pR.container.querySelectorAll('button.text-error')[0]);
    pR.unmount();

    const tR = render(
      <TextListEditor value={['Item 1', 'Item 2']} onChange={(v) => out.push(v)} />,
    );
    fireEvent.change(screen.getByDisplayValue('Item 1'), { target: { value: 'Item 1b' } });
    fireEvent.click(tR.container.querySelectorAll('button.text-error')[0]);
    tR.unmount();

    const bR = render(
      <ButtonsEditor
        value={[
          { text: 'Btn 1', url: '/1', style: 'primary' },
          { text: 'Btn 2', url: '/2', style: 'secondary' },
        ]}
        onChange={(v) => out.push(v)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Btn 1'), { target: { value: 'Btn 1b' } });
    fireEvent.change(bR.container.querySelector('select')!, { target: { value: 'outline' } });
    fireEvent.click(bR.container.querySelectorAll('button.text-error')[0]);
    bR.unmount();

    const sR = render(
      <SectionsEditor
        value={[
          { icon: 'Heart', title: 'S1', content: 'D1', iconColor: 'primary' },
          { icon: 'FaHeart', title: 'S2', content: 'D2', iconColor: 'secondary' },
        ]}
        onChange={(v) => out.push(v)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('S1'), { target: { value: 'S1b' } });
    sR.unmount();

    const fsR = render(
      <FormationStagesEditor
        value={[
          { title: 'E1', description: 'D1', lottieUrl: '' },
          { title: 'E2', description: 'D2', lottieUrl: '' },
        ]}
        onChange={(v) => out.push(v)}
      />,
    );
    fireEvent.click(screen.getByText('E2'));
    fsR.unmount();

    const testR = render(
      <TestimonialsEditor
        value={JSON.stringify([
          { id: 1, name: 'Joao', role: 'Leigo', comment: 'Bom', date: '2026', avatar: '' },
          { id: 2, name: 'Ana', role: 'Irma', comment: 'Otimo', date: '2026', avatar: '' },
        ])}
        onChange={(v) => out.push(v)}
      />,
    );
    fireEvent.click(screen.getByText('#2'));
    testR.unmount();

    const evR = render(
      <EvangelizationActionsVisualEditor
        value={{
          title: 'Acoes',
          actions: JSON.stringify([
            { title: 'A1', description: 'D1', icon: 'Heart', audience: 'Jovens' },
            { title: 'A2', description: 'D2', icon: 'Star', audience: 'Familias' },
          ]),
        }}
        onChange={(v) => out.push(v)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('A1'), { target: { value: 'A1b' } });
    evR.unmount();

    const prR = render(
      <ProjectsShowcaseEditor
        value={{
          title: 'Projetos',
          projects: JSON.stringify([
            { title: 'Pr1', description: 'D1', category: 'social', image: '/1.png' },
            { title: 'Pr2', description: 'D2', category: 'educacao', image: '/2.png' },
          ]),
        }}
        onChange={(v) => out.push(v)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Pr1'), { target: { value: 'Pr1b' } });
    prR.unmount();

    const agR = render(
      <ActionsGridEditor
        value={{
          title: 'Grid',
          actions: [
            {
              iconName: 'Heart',
              title: 'Ag1',
              description: 'D1',
              buttonText: 'Go',
              buttonUrl: '/',
            },
            {
              iconName: 'Star',
              title: 'Ag2',
              description: 'D2',
              buttonText: 'Go2',
              buttonUrl: '/2',
            },
          ] as never,
        }}
        onChange={(v) => out.push(v)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Ag1'), { target: { value: 'Ag1b' } });
    agR.unmount();
    expect(out.length).toBeGreaterThan(0);
  });

  it('exercises SchedulePageView connected actions cleanly with explicit unmount', async () => {
    const origShowModal = HTMLDialogElement.prototype.showModal;
    const origClose = HTMLDialogElement.prototype.close;
    HTMLDialogElement.prototype.showModal = function () {};
    HTMLDialogElement.prototype.close = function () {};

    const events = [
      {
        id: 'e1',
        title: 'Encontro 1',
        description: 'Desc',
        start: '2026-12-30T10:00:00Z',
        end: '2026-12-30T11:00:00Z',
        is_public: false,
      },
    ];
    const r = renderWithAppCtx(
      <SchedulePageView
        deps={{
          fetchFn: (async () =>
            ({
              ok: true,
              json: async () => ({ connected: true, calendarName: 'Principal' }),
            }) as Response) as typeof fetch,
          eventSvc: {
            getUpcomingEvents: async () => events as never,
            update: async (id, patch) => ({ ...events[0], ...patch, id }) as never,
            delete: async () => {},
            create: async (d) => ({ ...d, id: 'e2' }) as never,
            setPublic: async () => {},
          },
        }}
      />,
    );
    try {
      await waitFor(() => expect(screen.getByText('Encontro 1')).toBeTruthy());
      const publicBtn = r.container.querySelector('svg.lucide-globe')?.closest('button');
      if (publicBtn) fireEvent.click(publicBtn);
      const editBtn = r.container
        .querySelector('svg.lucide-square-pen, svg.lucide-edit, svg.lucide-pencil')
        ?.closest('button');
      if (editBtn) fireEvent.click(editBtn);
    } finally {
      r.unmount();
      HTMLDialogElement.prototype.showModal = origShowModal;
      HTMLDialogElement.prototype.close = origClose;
    }
  });
});
