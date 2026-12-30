import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { useBookReader } from '@/features/library/components/BookReader/hooks/useBookReader';
import type { BookChapter, BookReadingProgress } from '@/domain/library/types';

function createReaderDependencies(initialProgress: BookReadingProgress | null) {
  const pushes: string[] = [];
  const writes: Array<Record<string, unknown>> = [];
  const router: AppRouterInstance = {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: (href) => pushes.push(href),
    replace: () => {},
    prefetch: async () => {},
  };
  const progressRepo = {
    get: async () => initialProgress,
    upsert: async (input: Record<string, unknown>) => {
      writes.push(input);
      return { ...input, id: 'progress-wave12' } as BookReadingProgress;
    },
  };
  const annotationsDeps = {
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
  };
  const tagRepo = {
    findByUserAndBook: async () => [],
    add: async () => ({}) as never,
    update: async () => {},
    remove: async () => {},
  };
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <AppRouterContext.Provider value={router}>{children}</AppRouterContext.Provider>
  );

  return {
    router,
    pushes,
    writes,
    wrapper,
    deps: { router, progressRepo, annotationsDeps, tagRepo },
  };
}

const chapters: BookChapter[] = [
  {
    id: 'chapter-1',
    book_id: 'book-reader-wave12',
    order: 1,
    title: 'Primeiro',
    blocks: [{ id: 'block-1', kind: 'paragraph', ref: '1:1', content: 'Texto' }],
    created_at: '',
  },
  {
    id: 'chapter-2',
    book_id: 'book-reader-wave12',
    order: 2,
    title: 'Segundo',
    blocks: [{ id: 'block-2', kind: 'heading', content: 'Título' }],
    created_at: '',
  },
];

describe('Wave 12 — BookReader navigation and explicit progress actions', () => {
  it('continues from invalid saved refs, guards exit and saves the deepest point', async () => {
    const progress: BookReadingProgress = {
      id: 'progress-wave12',
      user_id: 'reader-wave12',
      book_id: 'book-reader-wave12',
      last_chapter_order: 2,
      last_ref: 'not-a-canonical-ref',
      percent: 45,
      updated_at: '2026-12-30T00:00:00.000Z',
    };
    const test = createReaderDependencies(progress);
    const { result, unmount } = renderHook(
      () =>
        useBookReader({
          userId: 'reader-wave12',
          bookId: 'book-reader-wave12',
          chapters,
          deps: test.deps,
        }),
      { wrapper: test.wrapper },
    );

    await waitFor(() => expect(result.current.progress?.id).toBe(progress.id));
    act(() => result.current.continueSaved());
    expect(result.current.isChapterMountRequested(2)).toBe(true);
    expect(result.current.showContinueBanner).toBe(false);

    act(() => result.current.handleBack());
    expect(result.current.showExitGuard).toBe(true);
    expect(test.pushes).toEqual([]);

    act(() => result.current.setActiveRef(2, '2:4'));
    act(() => result.current.setActiveRef(2, '2:2'));
    act(() => result.current.changeFontLevel(result.current.fontLevel + 1));
    expect(result.current.currentRef).toBe('2:4');
    expect(result.current.currentChapter?.order).toBe(2);

    await act(async () => result.current.handleSaveAndExit());
    expect(test.writes[0]).toMatchObject({
      last_chapter_order: 2,
      last_ref: '2:4',
      percent: 100,
    });
    expect(test.pushes).toEqual(['/app/dashboard/library']);

    await act(async () => result.current.handleComplete());
    expect(test.writes[1]).toMatchObject({ last_chapter_order: 2, percent: 100 });
    expect(result.current.completing).toBe(false);
    unmount();
  });

  it('clamps font size and ignores invalid chapter references', () => {
    const test = createReaderDependencies(null);
    const { result } = renderHook(
      () =>
        useBookReader({
          userId: 'reader-wave12',
          bookId: 'book-reader-wave12',
          chapters,
          deps: test.deps,
        }),
      { wrapper: test.wrapper },
    );

    act(() => result.current.changeFontLevel(-10));
    expect(result.current.fontLevel).toBe(0);
    act(() => result.current.changeFontLevel(99));
    expect(result.current.fontLevel).toBe(35);
    act(() => result.current.jumpToRef('invalid'));
    expect(result.current.isChapterMountRequested(1)).toBe(false);
  });
});
