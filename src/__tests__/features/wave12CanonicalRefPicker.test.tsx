import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { CanonicalRefPicker } from '@/features/library/components/CanonicalRefPicker/CanonicalRefPicker';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { LessonBookCitation } from '@/domain/formation/types';
import type { Book, BookChapter } from '@/domain/library/types';
import type { FirebaseUser } from '@/types/firebase-entities';

function makeAuthContext(): AuthContextProps {
  const user: FirebaseUser = {
    id: 'wave12-admin',
    name: 'Administrador Onda 12',
    email: 'onda12@recanto.org',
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

describe('Wave 12 — CanonicalRefPicker range and spoiler editing', () => {
  it('edits book metadata through DI and keeps the editor open when the service rejects', async () => {
    let currentBook: Book = {
      id: 'book-editor-wave12',
      title: 'Livro para editar',
      author: 'Recanto',
      created_by: 'wave12-admin',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: false,
      spoiler_mode: 'open',
      created_at: '2026-12-30T00:00:00.000Z',
    };
    const savedTitles: string[] = [];
    const chapter = {
      id: 'chapter-existing',
      book_id: currentBook.id,
      order: 1,
      title: 'Capítulo existente',
      blocks: [{ id: 'paragraph-1', kind: 'paragraph' as const, ref: '1:1', content: 'Texto' }],
      created_at: '',
    };
    const view = render(
      <AuthContext.Provider value={makeAuthContext()}>
        <CanonicalRefPicker
          citation={{ book_id: currentBook.id, start_ref: '1:1', end_ref: '1:1' }}
          onChange={() => {}}
          service={{
            listCatalog: async () => [currentBook],
            listChapters: async () => [chapter],
            saveBook: async (input) => {
              savedTitles.push(input.title);
              if (input.title === 'Falha ao salvar') throw new Error('Serviço indisponível');
              currentBook = { ...currentBook, ...input };
              return currentBook;
            },
            saveChapter: async () => chapter,
            deleteChapter: async () => {},
          }}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Capítulo existente')).toBeInTheDocument());
    fireEvent.click(screen.getByTitle('Editar metadados do livro'));
    fireEvent.change(screen.getByDisplayValue(currentBook.title), {
      target: { value: 'Livro atualizado' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar livro' }));
    await waitFor(() => expect(screen.queryByPlaceholderText('Ex: Filoteia')).toBeNull());

    fireEvent.click(screen.getByTitle('Editar metadados do livro'));
    fireEvent.change(screen.getByDisplayValue('Livro atualizado'), {
      target: { value: 'Falha ao salvar' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar livro' }));
    expect(await screen.findByText('Serviço indisponível')).toBeInTheDocument();
    expect(savedTitles).toEqual(['Livro atualizado', 'Falha ao salvar']);
    view.unmount();
  });

  it('clamps refs to the selected chapter, clears chapter numbers and toggles spoiler bounds', async () => {
    const book: Book = {
      id: 'book-wave12',
      title: 'Livro de formação',
      author: 'Recanto',
      created_by: 'wave12-admin',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_at: '2026-12-30T00:00:00.000Z',
    };
    const chapters: BookChapter[] = [
      {
        id: 'chapter-1',
        book_id: book.id,
        order: 1,
        title: 'Primeiro capítulo',
        blocks: [
          { id: 'p1', kind: 'paragraph', ref: '1:1', content: 'Um' },
          { id: 'p2', kind: 'paragraph', ref: '1:2', content: 'Dois' },
          { id: 'q1', kind: 'quote', ref: '1:3', content: 'Três' },
        ],
        created_at: '',
      },
      {
        id: 'chapter-2',
        book_id: book.id,
        order: 2,
        title: 'Segundo capítulo',
        blocks: [
          { id: 'p3', kind: 'paragraph', ref: '2:1', content: 'Quatro' },
          { id: 'p4', kind: 'paragraph', ref: '2:2', content: 'Cinco' },
        ],
        created_at: '',
      },
    ];
    const changes: LessonBookCitation[] = [];
    const citation: LessonBookCitation = {
      book_id: book.id,
      start_ref: '1:9',
      end_ref: '2:1',
      apply_spoiler: true,
      until_ref: '1:2',
    };

    const view = render(
      <AuthContext.Provider value={makeAuthContext()}>
        <CanonicalRefPicker
          citation={citation}
          onChange={(next) => changes.push(next)}
          service={{
            listCatalog: async () => [book],
            listChapters: async () => chapters,
            saveBook: async () => book,
            saveChapter: async () => chapters[0],
            deleteChapter: async () => {},
          }}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getByText('Segundo capítulo')).toBeInTheDocument());
    const selects = view.container.querySelectorAll('select');
    const startField = view.container.querySelectorAll('input[type="number"]')[0];
    expect(startField).toHaveClass('input-error');

    fireEvent.change(selects[1], { target: { value: '2' } });
    expect(changes.at(-1)?.start_ref).toBe('2:2');
    expect(view.container.querySelectorAll('input[type="number"]')[0]).not.toHaveClass(
      'input-error',
    );

    fireEvent.change(view.container.querySelectorAll('input[type="number"]')[0], {
      target: { value: '99' },
    });
    expect(changes.at(-1)?.start_ref).toBe('2:2');

    fireEvent.change(view.container.querySelectorAll('input[type="number"]')[0], {
      target: { value: '' },
    });
    expect(changes.at(-1)?.start_ref).toBe('2');

    fireEvent.change(selects[1], { target: { value: '' } });
    expect(changes.at(-1)?.start_ref).toBeUndefined();

    const spoilerToggle = view.container.querySelector('input[type="checkbox"]');
    expect(spoilerToggle).toBeChecked();
    fireEvent.click(spoilerToggle!);
    expect(changes.at(-1)?.apply_spoiler).toBeUndefined();
    expect(changes.at(-1)?.until_ref).toBeUndefined();
    view.unmount();
  });
});
