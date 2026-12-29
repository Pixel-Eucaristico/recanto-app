import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { BibliographyEditor } from '@/features/library/components/BibliographyEditor';
import { GlossaryEditor } from '@/features/library/components/GlossaryEditor';
import { CreditsEditor } from '@/features/library/components/CreditsEditor';
import { FootnotePanel } from '@/features/library/components/FootnotePanel';
import { FootnotePickerModal } from '@/features/library/components/FootnotePickerModal';
import { CitationPickerModal } from '@/features/library/components/CitationPickerModal';
import { ChapterListPanel } from '@/features/library/components/ChapterListPanel';
import { CategoryFilter } from '@/features/library/components/CategoryFilter';
import { BookSpoilerVeil } from '@/features/library/components/BookSpoilerVeil';
import { BookCatalogGrid } from '@/features/library/components/BookCatalogGrid';
import { BookReaderHeader } from '@/features/library/components/BookReader/components/BookReaderHeader';
import { BookTOC } from '@/features/library/components/BookReader/components/BookTOC';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type {
  Book,
  BookCategory,
  BookChapter,
  BookFootnote,
  BookGlossaryTerm,
  BookReference,
} from '@/domain/library/types';

const mockAuth: AuthContextProps = {
  user: {
    id: 'u1',
    uid: 'u1',
    email: 'u1@test.com',
    name: 'Maria',
    role: 'admin',
    created_at: '',
  } as unknown as AuthContextProps['user'],
  authProviders: [],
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

describe('Library Editors, Catalog & Reader Components', () => {
  it('renderiza BibliographyEditor, GlossaryEditor, CreditsEditor e FootnotePanel', () => {
    const refs: BookReference[] = [
      {
        id: 'r1',
        type: 'book',
        authors: [{ surname: 'Ávila', given_name: 'Teresa de' }],
        title: 'Castelo Interior',
        year: 1577,
      },
    ];
    const terms: BookGlossaryTerm[] = [
      { id: 'gt_agape', term: 'Ágape', definition: 'Amor divino incondicional' },
    ];
    const notes: BookFootnote[] = [
      { id: 'fn1', number: 1, anchor_block_id: '', content: 'Cf. Rom 5,5' },
    ];
    const changes: string[] = [];

    render(
      <div>
        <BibliographyEditor
          references={refs}
          citationStyle="abnt"
          onChange={(r) => changes.push(`bib:${r.length}`)}
        />
        <GlossaryEditor terms={terms} onChange={(t) => changes.push(`glo:${t.length}`)} />
        <CreditsEditor
          credits={{ title: 'Obra', authors: ['Autor A'] }}
          onChange={(c) => changes.push(`cred:${c.title ?? ''}`)}
        />
        <FootnotePanel
          footnotes={notes}
          chapterMarkdown="Texto sem marcador"
          onChange={(f) => changes.push(`fn:${f.length}`)}
          onInsertMarker={(m) => changes.push(`mark:${m}`)}
        />
      </div>,
    );

    expect(screen.getAllByText(/Castelo Interior/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Ágape')).toBeInTheDocument();
    expect(screen.getByText('órfã')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Inserir nota/i }));
    expect(changes).toContain('mark:[^2]');
    expect(changes).toContain('fn:2');
  });

  it('renderiza FootnotePickerModal, CitationPickerModal, ChapterListPanel e CategoryFilter', () => {
    const picked: string[] = [];
    const fn: BookFootnote[] = [
      { id: 'f1', number: 1, anchor_block_id: '', content: 'Nota órfã' },
      { id: 'f2', number: 2, anchor_block_id: '', content: 'Nota usada' },
    ];
    const refItem: BookReference = {
      id: 'r1',
      type: 'book',
      authors: [{ surname: 'Agostinho', given_name: 'Santo' }],
      title: 'Confissões',
      year: 400,
    };
    const chapters: BookChapter[] = [
      {
        id: 'ch1',
        book_id: 'b1',
        order: 1,
        title: 'Capítulo Um',
        kind: 'chapter',
        blocks: [{ id: 'blk1', kind: 'paragraph', content: 'Texto', ref: '1:1' }],
        created_at: '',
      },
    ];
    const cats: BookCategory[] = [
      { id: 'cat1', name: 'Patrística', slug: 'patristica', order: 0, created_at: '' },
    ];

    render(
      <div>
        <FootnotePickerModal
          footnotes={fn}
          chapterMarkdown="Texto com [^2]."
          onInsert={(n) => picked.push(`fn:${n}`)}
          onCreate={() => 3}
          onUpdate={() => {}}
          onDelete={() => {}}
          onClose={() => picked.push('fn-close')}
        />
        <CitationPickerModal
          references={[refItem]}
          citationStyle="abnt"
          onClose={() => picked.push('cit-close')}
          onPick={(txt) => picked.push(txt)}
        />
        <ChapterListPanel
          chapters={chapters}
          onCreate={() => picked.push('ch-new')}
          onEdit={() => picked.push('ch-edit')}
          onDelete={() => picked.push('ch-del')}
        />
        <CategoryFilter
          categories={cats}
          activeCategoryId={null}
          onChangeCategory={(id) => picked.push(`cat:${id}`)}
          search=""
          onChangeSearch={(s) => picked.push(`search:${s}`)}
        />
      </div>,
    );

    expect(screen.getByText(/1 nota\(s\) órfã/i)).toBeInTheDocument();
    expect(screen.getByText('Capítulo Um')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Nova seção/i }));
    fireEvent.click(screen.getByRole('button', { name: /Patrística/i }));
    expect(picked).toContain('ch-new');
    expect(picked).toContain('cat:cat1');

    fireEvent.click(screen.getByText(/Confissões/i));
    expect(picked.some((p) => p.includes('AGOSTINHO'))).toBe(true);
  });

  it('renderiza BookSpoilerVeil, BookCatalogGrid, BookReaderHeader e BookTOC', () => {
    const book: Book = {
      id: 'b1',
      title: 'Tratado da Oração',
      subtitle: 'Edição crítica',
      author: 'São Afonso',
      category_ids: [],
      tags: [],
      required_roles: [],
      age_rating: 'L',
      is_published: true,
      spoiler_mode: 'open',
      created_by: 'u1',
      created_at: '',
    };
    const chapters: BookChapter[] = [
      {
        id: 'ch1',
        book_id: 'b1',
        order: 1,
        title: 'Da necessidade da oração',
        kind: 'chapter',
        blocks: [
          { id: 'h1', kind: 'heading', heading_level: 2, content: 'Introdução' },
          { id: 'p1', kind: 'paragraph', content: 'Quem ora se salva.', ref: '1:1' },
        ],
        created_at: '',
      },
    ];
    const jumps: string[] = [];

    render(
      <AuthContext.Provider value={mockAuth}>
        <BookSpoilerVeil visibleUntil="Capítulo 2" />
        <BookCatalogGrid books={[book]} manager />
        <BookReaderHeader
          book={book}
          fontLevel={4}
          fontPx={18}
          readPercent={45}
          truncated
          visibleUntil="Capítulo 2"
          changeFontLevel={(v) => jumps.push(`font:${v}`)}
          onBack={() => jumps.push('back')}
          onOpenDrawer={() => jumps.push('drawer')}
          onScrollToTop={() => jumps.push('top')}
          notificationService={{
            list: async () => [],
            markRead: async () => {},
            markAllRead: async () => {},
          }}
        />
        <BookTOC
          book={book}
          chapters={chapters}
          activeChapter={1}
          visibleUntil="Capítulo 2"
          readPercent={45}
          lastChapterOrder={1}
          lastRef="1:1"
          lastBookmarkAt="2025-01-01"
          highlights={[]}
          comments={[]}
          tags={[]}
          onJump={(o) => jumps.push(`jump:${o}`)}
          onJumpToHeading={(o, b) => jumps.push(`head:${o}:${b}`)}
          onJumpToQuickRef={(r) => jumps.push(`ref:${r}`)}
        />
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Conteúdo bloqueado')).toBeInTheDocument();
    expect(screen.getAllByText('Tratado da Oração').length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole('button', { name: /Voltar ao topo/i }));
    fireEvent.click(screen.getByRole('button', { name: /Fonte menor/i }));
    expect(jumps).toContain('top');
    expect(jumps).toContain('font:3');
  });
});
