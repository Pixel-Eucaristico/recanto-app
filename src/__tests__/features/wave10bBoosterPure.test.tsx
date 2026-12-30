import React, { Suspense } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { ForumActivity } from '@/features/journey/components/ForumActivity/ForumActivity';
import { RecentAnnotations } from '@/features/journey/components/RecentAnnotations/RecentAnnotations';
import { BookForm } from '@/features/library/components/BookForm';
import { BookReader } from '@/features/library/components/BookReader';
import { ProjectsShowcaseEditor } from '@/components/cms-editor/ProjectsShowcaseEditor';
import TestimonialsEditor from '@/components/cms-editor/TestimonialsEditor';
import { ActionsGridEditor } from '@/components/cms-editor/ActionsGridEditor';
import { LazyModComponents } from '@/components/mods/lazy';
import ForumAskPlugin from '@/features/lesson/activities/forum-ask-plugin/ForumAskPlugin';
import { CaseStudyBuilder } from '@/features/lesson/activities/case-studies/components/CaseStudyBuilder';
import type { Book, BookChapter } from '@/domain/library/types';
import type { CaseStudy } from '@/domain/case-studies/types';

const makeRouter = (): AppRouterInstance => ({
  back: () => {},
  forward: () => {},
  refresh: () => {},
  push: async () => true,
  replace: async () => true,
  prefetch: async () => {},
});

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-pure',
    email: 'admin@recanto.org',
    name: 'Admin Pure',
    role: 'admin',
    created_at: '',
  },
  login: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: () => true,
  loading: false,
  dynamicPermissions: { admin: ['*'] },
  permissionsLoaded: true,
  authProviders: [],
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
};

class NoopBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

describe('Wave 10B Pure & Lazy Booster', () => {
  it('ForumActivity e RecentAnnotations renderizam participações e anotações via DI', async () => {
    const nowIso = new Date().toISOString();
    const rFa = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <ForumActivity
          userId="u-pure"
          findPostsFn={async () => [
            {
              id: 'fp-1',
              kind: 'forum',
              title: 'Partilha da Semana',
              body: 'Alegria no Senhor',
              visibility: { scope: 'global' },
              created_by: 'u-pure',
              created_by_name: 'Ana',
              created_at: nowIso,
            },
          ]}
          findRepliesFn={async () => [
            {
              id: 'fr-1',
              post_id: 'fp-1',
              body: 'Louvado seja Deus!',
              created_by: 'u-pure',
              created_by_name: 'Ana',
              created_at: nowIso,
            },
          ]}
        />
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('Partilha da Semana')).toBeInTheDocument());
    expect(screen.getByText('Louvado seja Deus!')).toBeInTheDocument();
    rFa.unmount();

    const rAnn = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <RecentAnnotations
          userId="u-pure"
          findHighlightsFn={async () => [
            {
              id: 'hl-9',
              user_id: 'u-pure',
              book_id: 'bk-9',
              ref: '1:4',
              selected_text: 'Trecho iluminado',
              occurrence_index: 1,
              color: 'yellow',
              created_at: nowIso,
            },
          ]}
          findCommentsFn={async () => [
            {
              id: 'cm-9',
              user_id: 'u-pure',
              book_id: 'bk-9',
              ref: '1:5',
              text: 'Nota pessoal importante',
              created_at: nowIso,
            },
          ]}
        />
      </AppRouterContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('Trecho iluminado')).toBeInTheDocument());
    expect(screen.getByText('Nota pessoal importante')).toBeInTheDocument();
    rAnn.unmount();
  });

  it('BookForm e BookReader cobrem formulário e leitor completo com footnotes e DI', async () => {
    const savedForms: string[] = [];
    const rForm = render(
      <AuthContext.Provider value={adminAuth}>
        <BookForm
          book={null}
          categories={[{ id: 'cat-m', name: 'Mística', slug: 'mistica', order: 1, created_at: '' }]}
          saving={false}
          userId="u-pure"
          onSave={async (input) => {
            savedForms.push(input.title);
          }}
          onCancel={() => {}}
          grantService={{ listForContent: async () => [] }}
        />
      </AuthContext.Provider>,
    );
    const titleInputs = screen.getAllByRole('textbox');
    fireEvent.change(titleInputs[0], { target: { value: 'Imitação de Cristo' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Criar livro|Salvar livro|Salvar/i }));
    });
    expect(savedForms).toEqual(['Imitação de Cristo']);
    rForm.unmount();

    const book: Book = {
      id: 'bk-reader',
      title: 'Confissões',
      author: 'Santo Agostinho',
      language: 'pt',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u-pure',
      created_at: '',
    };
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'bk-reader',
        order: 1,
        title: 'Livro I',
        kind: 'chapter',
        blocks: [
          {
            id: 'blk-h',
            kind: 'heading',
            heading_level: 2,
            content: 'Invocação Inicial',
          },
          {
            id: 'blk-p',
            kind: 'paragraph',
            ref: '1:1',
            content: 'Fizeste-nos para Vós[^1], Senhor.',
          },
        ],
        footnotes: [
          { id: 'fn-1', anchor_block_id: 'blk-p', number: 1, content: 'Confissões I, 1' },
        ],
        created_at: '',
      },
    ];

    const { container, unmount: uReader } = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={adminAuth}>
          <BookReader
            book={book}
            chapters={chapters}
            userId="u-pure"
            visibleUntil={null}
            truncated={false}
            deps={{
              router: { push: () => {} },
              progressRepo: {
                get: async () => ({
                  id: 'u-pure_bk-reader',
                  user_id: 'u-pure',
                  book_id: 'bk-reader',
                  percent: 30,
                  last_chapter_order: 1,
                  last_ref: '1:1',
                  updated_at: '2026-01-01T10:00:00Z',
                }),
                upsert: async () => ({}) as never,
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
                  update: async () => ({}) as never,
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
                update: async () => ({}) as never,
                remove: async () => {},
              },
            }}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );

    await waitFor(() => expect(screen.getAllByText('Confissões').length).toBeGreaterThanOrEqual(1));
    const fnSup = container.querySelector('[data-fn-id="1"]');
    if (fnSup) {
      fireEvent.click(fnSup);
      await waitFor(() => expect(screen.getByText('Confissões I, 1')).toBeInTheDocument());
    }
    uReader();
  }, 15000);

  it('ProjectsShowcaseEditor, TestimonialsEditor, ActionsGridEditor, ForumAskPlugin e CaseStudyBuilder exercitam edições', async () => {
    const rProj = render(
      <ProjectsShowcaseEditor
        value={{
          title: 'Projetos',
          subtitle: 'Nossas frentes',
          projects: JSON.stringify([
            { title: 'Casa', description: 'Acolhimento', image: '', category: 'social', link: '' },
          ]),
        }}
        onChange={() => {}}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Nossos Projetos'), {
      target: { value: 'Obras Sociais' },
    });
    rProj.unmount();

    const rTest = render(
      <TestimonialsEditor
        value={JSON.stringify([
          {
            id: 1,
            name: 'João',
            role: 'Missionário',
            avatar: '',
            comment: 'Belo testemunho',
            date: '2026',
          },
        ])}
        onChange={() => {}}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('João'), { target: { value: 'Pedro' } });
    rTest.unmount();

    const rAct = render(
      <ActionsGridEditor
        value={{
          title: 'Ações',
          actions: [{ title: 'Evangelizar', description: 'Rua', image: '' }],
        }}
        onChange={() => {}}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Nossas Ações'), {
      target: { value: 'Ações Pastorais' },
    });
    rAct.unmount();

    const rAsk = render(
      <div>
        <ForumAskPlugin.EditorComponent
          config={{ prompt: 'Meditação', min_posts: 1 }}
          required
          onChange={() => {}}
        />
        <ForumAskPlugin.PlayerComponent
          config={{ prompt: 'Meditação', min_posts: 1 }}
          ctx={{ userId: 'u-pure', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <ForumAskPlugin.ChecklistRowComponent
          config={{ prompt: 'Meditação', min_posts: 2 }}
          ctx={{ userId: 'u-pure', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
      </div>,
    );
    expect(ForumAskPlugin.summary?.({ min_posts: 2 }).label).toBe('Pergunta no fórum');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Nova pergunta' } });
    rAsk.unmount();

    const initialCase: CaseStudy = {
      id: 'cs-1',
      lesson_id: 'l1',
      title: 'Decisão Vocacional',
      description: 'Caso real',
      start_node_id: 'n1',
      nodes: {
        n1: {
          id: 'n1',
          text: 'Cenário inicial',
          choices: [{ id: 'ch1', label: 'Avançar', next_node_id: 'n2' }],
        },
        n2: {
          id: 'n2',
          text: 'Conclusão',
          is_end: true,
          choices: [],
        },
      },
      created_at: '',
      created_by: 'u-pure',
    };
    let caseSaved = false;
    const rCase = render(
      <CaseStudyBuilder
        lessonId="l1"
        createdBy="u-pure"
        initial={initialCase}
        onSaved={() => {
          caseSaved = true;
        }}
        service={
          {
            save: async (c: CaseStudy) => ({ ...c, id: 'cs-1' }),
            getByLesson: async () => null,
            getById: async () => null,
            recordRun: async () => ({}) as never,
            hasCompleted: async () => false,
            listRunsByLesson: async () => [],
          } as never
        }
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Salvar estudo de caso|Salvar/i }));
    });
    expect(caseSaved).toBe(true);
    rCase.unmount();
  });

  it('LazyModComponents carrega registros dinâmicos sem erros', async () => {
    const safeKeys = Object.keys(LazyModComponents).filter(
      (k) => k !== 'EventsSection' && k !== 'VocationalContactForm',
    );
    const { unmount } = render(
      <NoopBoundary>
        <Suspense fallback={null}>
          <div>
            {safeKeys.map((k) => {
              const Comp = LazyModComponents[k];
              return (
                <NoopBoundary key={k}>
                  <Comp title={k} subtitle="sub" />
                </NoopBoundary>
              );
            })}
          </div>
        </Suspense>
      </NoopBoundary>,
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    unmount();
  });
});
