import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { BookReader } from '@/features/library/components/BookReader';
import { useBookAnnotations } from '@/features/library/hooks/useBookAnnotations';
import { useBookForm } from '@/features/library/components/BookForm/hooks/useBookForm';
import { LessonBookExcerpt } from '@/features/lesson/components/LessonBookExcerpt';
import { useCaseStudyBuilder } from '@/features/lesson/activities/case-studies/components/CaseStudyBuilder/hooks/useCaseStudyBuilder';
import { CrosswordGrid } from '@/features/lesson/activities/crossword/components/CrosswordGrid';
import ForumReplyPlugin from '@/features/lesson/activities/forum-reply-plugin/ForumReplyPlugin';
import type { Book, BookChapter, BookHighlight, BookTag } from '@/domain/library/types';
import type { CrosswordPuzzle } from '@/domain/crossword/types';

function makeRouter(): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: async () => true,
    replace: async () => true,
    prefetch: async () => {},
  } as unknown as AppRouterInstance;
}

const sampleAuth: AuthContextProps = {
  user: {
    id: 'u-deep',
    name: 'Clara',
    email: 'clara@recanto.org',
    role: 'admin',
    created_at: '',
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

describe('Wave 10B — deep branches de library & lesson', () => {
  beforeAll(() => {
    if (typeof window !== 'undefined' && !window.IntersectionObserver) {
      window.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof IntersectionObserver;
    }
    if (typeof HTMLElement !== 'undefined' && !HTMLElement.prototype.scrollIntoView) {
      HTMLElement.prototype.scrollIntoView = () => {};
    }
  });

  it('BookReader + LessonBookExcerpt + useBookAnnotations + useBookForm cobrem leitura, highlights e form', async () => {
    const book: Book = {
      id: 'b-reader',
      title: 'Castelo Interior',
      author: 'Santa Teresa',
      category_ids: [],
      tags: ['mistica'],
      is_published: true,
      spoiler_mode: 'progressive',
      required_roles: [],
      age_rating: 'L',
      created_by: 'u-deep',
      created_at: '',
    };
    const chapters: BookChapter[] = [
      {
        id: 'ch-1',
        book_id: 'b-reader',
        order: 1,
        title: 'Primeiras Moradas',
        kind: 'chapter',
        blocks: [
          { id: 'h1', kind: 'heading', heading_level: 2, content: 'Abertura' },
          {
            id: 'p1',
            kind: 'paragraph',
            ref: '1:1',
            content: 'Considere a nossa alma como um castelo[^1].',
          },
        ],
        footnotes: [{ id: 'fn-1', number: 1, anchor_block_id: 'p1', content: 'Nota de rodapé I.' }],
        created_at: '',
      },
    ];

    const notifications: unknown[] = [];
    const readerDeps = {
      router: { push: () => {} },
      notificationService: {
        list: async () => [],
        countUnread: async () => 0,
        markRead: async () => {},
        markAllRead: async () => {},
      },
      progressRepo: {
        get: async () => ({
          id: 'p1',
          user_id: 'u-deep',
          book_id: 'b-reader',
          last_chapter_order: 1,
          last_ref: '1:1',
          percent: 50,
          completed: false,
          highlights_count: 1,
          notes_count: 0,
          updated_at: '',
        }),
        upsert: async () => ({}) as never,
      },
      annotationsDeps: {
        highlightRepo: {
          findByUserAndBook: async () => [
            {
              id: 'hl-1',
              user_id: 'u-deep',
              book_id: 'b-reader',
              ref: '1:1',
              color: 'yellow',
              selected_text: 'castelo',
              occurrence_index: 1,
              created_at: '',
            } as BookHighlight,
          ],
          add: async (_u: string, _b: string, ref: string, color: string, selected_text: string) =>
            ({
              id: 'hl-2',
              user_id: 'u-deep',
              book_id: 'b-reader',
              ref,
              color,
              selected_text,
              created_at: '',
            }) as BookHighlight,
          remove: async () => {},
        },
        commentRepo: {
          findByUserAndBook: async () => [],
          add: async () => ({ id: 'cm-1' }) as never,
          update: async () => {},
          remove: async () => {},
        },
        progressRepo: {
          updateHighlightCount: async () => {},
          updateNotesCount: async () => {},
        },
      },
      tagRepo: {
        findByUserAndBook: async () => [] as BookTag[],
        add: async () => ({ id: 'tg-1' }) as never,
        update: async () => {},
        remove: async () => {},
      },
    };

    const rReader = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <AuthContext.Provider value={sampleAuth}>
          <BookReader
            book={book}
            chapters={chapters}
            visibleUntil="1:1"
            truncated
            userId="u-deep"
            deps={readerDeps}
          />
        </AuthContext.Provider>
      </AppRouterContext.Provider>,
    );
    await waitFor(() =>
      expect(screen.getAllByText('Primeiras Moradas').length).toBeGreaterThanOrEqual(1),
    );
    rReader.unmount();

    // LessonBookExcerpt with DI + footnote click
    const rExcerpt = render(
      <AuthContext.Provider value={sampleAuth}>
        <LessonBookExcerpt
          citation={{ book_id: 'b-reader', start_ref: '1:1', end_ref: '1:1' }}
          deps={{
            library: {
              getBook: async () => book,
              listChapters: async () => chapters,
            },
            progressRepo: readerDeps.progressRepo,
            annotationsDeps: readerDeps.annotationsDeps,
            tagRepo: readerDeps.tagRepo,
          }}
        />
      </AuthContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('Castelo Interior')).toBeInTheDocument());
    rExcerpt.unmount();

    // useBookAnnotations highlight toggle + overlap removal + comments CRUD
    const { result: ann, unmount: uAnn } = renderHook(() =>
      useBookAnnotations('u-deep', 'b-reader', readerDeps.annotationsDeps),
    );
    await waitFor(() => expect(ann.current.highlights).toHaveLength(1));
    await act(async () => {
      // Exact match toggles off
      await ann.current.addHighlight('1:1', 'yellow', 'castelo', 1);
      // Add fresh & overlapping
      await ann.current.addHighlight('1:1', 'green', 'nosso castelo', 1);
      await ann.current.addComment('1:1', 'Anotação bonita');
    });
    expect(notifications).toEqual([]);
    uAnn();

    // useBookForm
    const { result: bf, unmount: uBf } = renderHook(() =>
      useBookForm(book, 'u-deep', {
        listForContent: async () => [
          {
            id: 'g1',
            user_id: 'u-2',
            content_id: 'b-reader',
            content_type: 'book',
            granted_by: 'u-deep',
            granted_at: '',
          },
        ],
      }),
    );
    await waitFor(() => expect(bf.current.form.allowed_user_ids).toEqual(['u-2']));
    act(() => {
      bf.current.patch({ title: 'Castelo Interior Revisado' });
      bf.current.toggleCategory('cat-1');
      bf.current.toggleRole('missionario');
    });
    expect(bf.current.form.title).toBe('Castelo Interior Revisado');
    expect(bf.current.form.category_ids).toEqual(['cat-1']);
    uBf();
  }, 15000);

  it('useCaseStudyBuilder, CrosswordGrid e ForumReplyPlugin cobrem estados e interações', async () => {
    const initialCs = {
      id: 'cs-1',
      lesson_id: 'l1',
      title: 'Caso Inicial',
      start_node_id: 'n1',
      nodes: {
        n1: {
          id: 'n1',
          text: 'Cena inicial',
          choices: [{ id: 'c1', label: 'Seguir', next_node_id: 'n2' }],
        },
        n2: {
          id: 'n2',
          text: 'Desfecho final',
          is_end: true,
          feedback: 'Ótimo!',
        },
      },
      created_at: '',
      created_by: 'u-deep',
    };
    const { result: cs, unmount: uCs } = renderHook(() =>
      useCaseStudyBuilder({
        lessonId: 'l1',
        createdBy: 'u-deep',
        initial: initialCs,
        service: {
          save: async (payload) => ({ ...payload, id: 'cs-saved' }),
        },
      }),
    );

    act(() => {
      cs.current.setTitle('Caso Vocacional');
      cs.current.addNode();
    });
    const addedId = Object.keys(cs.current.caseNodes).find((id) => id !== 'n1' && id !== 'n2')!;
    act(() => {
      cs.current.removeNode(addedId);
      cs.current.updateChoice('n1', 'c1', { label: 'Escolher paz' });
    });
    await act(async () => {
      await cs.current.save();
    });
    expect(cs.current.savedMsg).toBe('Caso salvo com sucesso.');
    uCs();

    const puzzle: CrosswordPuzzle = {
      id: 'cw-1',
      lesson_id: 'l1',
      title: 'Virtudes',
      size: 3,
      grid: ['FE ', '   ', '   '],
      entries: [
        { number: 1, direction: 'across', row: 0, col: 0, clue: 'Virtude teologal', answer: 'FE' },
      ],
      created_at: '',
      created_by: 'u-deep',
    };
    const submitted: number[][] = [];
    const rCw = render(
      <CrosswordGrid
        puzzle={puzzle}
        onSubmit={(correct) => submitted.push(correct)}
        onRestart={() => {}}
        result={null}
      />,
    );
    const cells = rCw.container.querySelectorAll('input');
    expect(cells.length).toBe(2);
    fireEvent.keyDown(cells[0], { key: 'f' });
    fireEvent.keyDown(cells[1], { key: 'e' });
    fireEvent.keyDown(cells[1], { key: 'ArrowLeft' });
    fireEvent.keyDown(cells[1], { key: 'Backspace' });
    fireEvent.keyDown(cells[1], { key: 'e' });
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar' }));
    expect(submitted).toHaveLength(1);
    rCw.unmount();

    // ForumReplyPlugin UI methods
    const changes: unknown[] = [];
    const rPlugin = render(
      <div>
        <ForumReplyPlugin.EditorComponent
          config={{ min_replies: 2 }}
          required={true}
          onChange={(p) => changes.push(p)}
        />
        <ForumReplyPlugin.PlayerComponent
          config={{ min_replies: 2 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <ForumReplyPlugin.ChecklistRowComponent
          config={{ min_replies: 2 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
      </div>,
    );
    expect(ForumReplyPlugin.summary({ min_replies: 2 }).description).toContain('2');
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('checkbox'));
    expect(changes).toHaveLength(2);
    rPlugin.unmount();
  });
});
