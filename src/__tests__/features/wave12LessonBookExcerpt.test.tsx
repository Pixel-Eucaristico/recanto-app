import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { LessonBookExcerpt } from '@/features/lesson/components/LessonBookExcerpt/LessonBookExcerpt';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { Book, BookChapter, BookReadingProgress } from '@/domain/library/types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthContext(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'wave12-reader',
    name: 'Leitor Onda 12',
    email: 'leitor12@recanto.org',
    role: 'admin',
    features: ['*'],
    created_at: '2026-12-30T00:00:00.000Z',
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

function renderWithContext(ui: React.ReactElement) {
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
      <AuthContext.Provider value={makeAuthContext()}>{ui}</AuthContext.Provider>
    </AppRouterContext.Provider>,
  );
}

const book: Book = {
  id: 'book-excerpt-wave12',
  title: 'Livro de formação',
  author: 'Recanto',
  created_by: 'wave12-reader',
  category_ids: [],
  tags: [],
  required_roles: [],
  age_rating: 'L',
  is_published: true,
  spoiler_mode: 'open',
  created_at: '2026-12-30T00:00:00.000Z',
};

function createChapter(kind: NonNullable<BookChapter['kind']>, order: number): BookChapter {
  return {
    id: `chapter-${kind}`,
    book_id: book.id,
    order,
    kind,
    title: `Título ${kind}`,
    blocks: [
      { id: `block-${kind}`, kind: 'paragraph', ref: `${order}:1`, content: `Texto ${kind}` },
    ],
    created_at: '2026-12-30T00:00:00.000Z',
  };
}

function emptyAnnotationDeps() {
  return {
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
}

function emptyTagRepo() {
  return {
    findByUserAndBook: async () => [],
    add: async () => ({}) as never,
    update: async () => {},
    remove: async () => {},
  };
}

describe('Wave 12 — LessonBookExcerpt section types and reading progress', () => {
  it('labels each supported non-body section kind and ordinary chapter', async () => {
    const chapters = [
      createChapter('credits', 1),
      createChapter('preface', 2),
      createChapter('introduction', 3),
      createChapter('bibliography', 4),
      createChapter('glossary', 5),
      createChapter('appendix', 6),
      createChapter('notes', 7),
      createChapter('about', 8),
      createChapter('chapter', 9),
    ];
    const view = renderWithContext(
      <LessonBookExcerpt
        citation={{ book_id: book.id }}
        deps={{
          library: { getBook: async () => book, listChapters: async () => chapters },
          progressRepo: { get: async () => null, upsert: async () => ({}) as BookReadingProgress },
          annotationsDeps: emptyAnnotationDeps(),
          tagRepo: emptyTagRepo(),
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Título about')).toBeInTheDocument());
    for (const label of [
      'Folha de Rosto',
      'Prefácio',
      'Introdução',
      'Bibliografia',
      'Glossário',
      'Apêndice',
      'Notas',
      'Sobre',
      'Capítulo 9',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    view.unmount();
  });

  it('shows an already-read excerpt and persists the final canonical ref', async () => {
    const chapter = createChapter('chapter', 1);
    const updates: Array<Partial<BookReadingProgress>> = [];
    const saved: BookReadingProgress = {
      id: 'progress-wave12',
      user_id: 'wave12-reader',
      book_id: book.id,
      last_chapter_order: 1,
      last_ref: '1:1',
      percent: 100,
      updated_at: '2026-12-30T00:00:00.000Z',
    };
    const view = renderWithContext(
      <LessonBookExcerpt
        citation={{ book_id: book.id, start_ref: '1:1', end_ref: '1:1' }}
        deps={{
          library: { getBook: async () => book, listChapters: async () => [chapter] },
          progressRepo: {
            get: async () => saved,
            upsert: async (input) => {
              updates.push(input);
              return { ...saved, ...input };
            },
          },
          annotationsDeps: emptyAnnotationDeps(),
          tagRepo: emptyTagRepo(),
        }}
      />,
    );

    const readButton = await screen.findByRole('button', { name: 'Lido' });
    fireEvent.click(readButton);
    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toMatchObject({ last_chapter_order: 1, last_ref: '1:1', percent: 100 });
    view.unmount();
  });
});
