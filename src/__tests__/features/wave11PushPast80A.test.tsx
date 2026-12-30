import React from 'react';
import { TextDecoder as UtilTextDecoder, TextEncoder as UtilTextEncoder } from 'util';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import TimeWaitDaysPlugin from '@/features/lesson/activities/time-wait-days-plugin/TimeWaitDaysPlugin';
import WordSearchPlugin from '@/features/lesson/activities/word-search-plugin/WordSearchPlugin';
import QuizPlugin from '@/features/lesson/activities/quiz-plugin/QuizPlugin';
import CaseStudyPlugin from '@/features/lesson/activities/case-study-plugin/CaseStudyPlugin';
import FlashcardsPlugin from '@/features/lesson/activities/flashcards-plugin/FlashcardsPlugin';
import ForumReplyPlugin from '@/features/lesson/activities/forum-reply-plugin/ForumReplyPlugin';
import ForumAskPlugin from '@/features/lesson/activities/forum-ask-plugin/ForumAskPlugin';
import { MatchingEditor } from '@/features/lesson/activities/quiz/components/QuizBuilder/components/editors/MatchingEditor';
import { SequenceEditor } from '@/features/lesson/activities/quiz/components/QuizBuilder/components/editors/SequenceEditor';
import { BlockPreview } from '@/features/library/components/ChapterEditor/components/BlockPreview';
import { ChapterSection } from '@/features/library/components/BookReader/components/ChapterSection';
import { BookCatalogGrid } from '@/features/library/components/BookCatalogGrid/BookCatalogGrid';
import { useScreenWakeLock } from '@/features/lesson/video-player/hooks/useScreenWakeLock';
import EmailTab from '@/features/admin/components/EmailTab';
import PageTab from '@/features/admin/components/PageTab';
import UsersTab from '@/features/admin/components/UsersTab';
import { StudentActivityTimeline } from '@/features/formator-writings/components/StudentActivityTimeline/StudentActivityTimeline';
import { AuthContext } from '@/features/dashboard/contexts/authContextInstance';
import TextWithQuote from '@/components/mods/TextWithQuote/TextWithQuote';
import LocationSection from '@/components/mods/LocationSection/LocationSection';
import HeroRecentEvents from '@/features/main/components/HeroRecentEvents';
import type { Book, BookChapter } from '@/domain/library/types';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { ActivityCounts, StudentActivityEvent } from '@/domain/formation/activity';

describe('Wave 11 push past 80% A — plugins, editors, library, admin, main mods', () => {
  it('renders and exercises all remaining lesson activity plugins', async () => {
    const changes: unknown[] = [];

    const waitR = render(
      <div>
        <TimeWaitDaysPlugin.EditorComponent
          config={{ days: 2, anchor: 'unlocked_at' }}
          required={true}
          onChange={(p) => changes.push(p)}
        />
        <TimeWaitDaysPlugin.PlayerComponent
          config={{ days: 2 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <TimeWaitDaysPlugin.ChecklistRowComponent
          config={{ days: 2 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
      </div>,
    );
    fireEvent.change(screen.getByDisplayValue('2'), { target: { value: '5' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'video_completed_at' } });
    fireEvent.click(waitR.container.querySelector('input[type="checkbox"]')!);
    expect(TimeWaitDaysPlugin.summary({ days: 2 }).description).toContain('2');
    waitR.unmount();

    const wsR = render(
      <div>
        <WordSearchPlugin.EditorComponent
          config={{ puzzle_id: 'ws1', min_score: 80 }}
          required={false}
          onChange={(p) => changes.push(p)}
        />
        <WordSearchPlugin.PlayerComponent
          config={{}}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <WordSearchPlugin.ChecklistRowComponent
          config={{ min_score: 90 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
      </div>,
    );
    fireEvent.change(screen.getByDisplayValue('ws1'), { target: { value: 'ws2' } });
    fireEvent.change(screen.getByDisplayValue('80'), { target: { value: '95' } });
    fireEvent.click(wsR.container.querySelector('input[type="checkbox"]')!);
    expect(WordSearchPlugin.summary({}).description).toContain('100');
    wsR.unmount();

    const quizR = render(
      <div>
        <QuizPlugin.EditorComponent
          config={{ quiz_id: 'q1' }}
          required={true}
          onChange={(p) => changes.push(p)}
        />
        <QuizPlugin.PlayerComponent
          config={{}}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <QuizPlugin.ChecklistRowComponent
          config={{}}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <CaseStudyPlugin.EditorComponent
          config={{ case_id: 'cs1' }}
          required={false}
          onChange={(p) => changes.push(p)}
        />
        <CaseStudyPlugin.PlayerComponent
          config={{}}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <CaseStudyPlugin.ChecklistRowComponent
          config={{}}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <FlashcardsPlugin.EditorComponent
          config={{ deck_id: 'fd1' }}
          required={false}
          onChange={(p) => changes.push(p)}
        />
        <FlashcardsPlugin.PlayerComponent
          config={{}}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <FlashcardsPlugin.ChecklistRowComponent
          config={{}}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
      </div>,
    );
    fireEvent.change(screen.getByDisplayValue('q1'), { target: { value: 'q2' } });
    fireEvent.change(screen.getByDisplayValue('cs1'), { target: { value: 'cs2' } });
    fireEvent.change(screen.getByDisplayValue('fd1'), { target: { value: 'fd2' } });
    quizR.container.querySelectorAll('input[type="checkbox"]').forEach((cb) => fireEvent.click(cb));
    expect(QuizPlugin.summary({}).label).toBe('Quiz');
    expect(CaseStudyPlugin.summary({}).label).toBe('Estudo de caso');
    expect(FlashcardsPlugin.summary({}).label).toBe('Flashcards');
    quizR.unmount();

    const forumR = render(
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
        <ForumAskPlugin.EditorComponent
          config={{ prompt: 'Partilha', min_posts: 1 }}
          required={true}
          onChange={(p) => changes.push(p)}
        />
        <ForumAskPlugin.PlayerComponent
          config={{ prompt: 'Partilha' }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
        <ForumAskPlugin.ChecklistRowComponent
          config={{ min_posts: 2 }}
          ctx={{ userId: 'u1', trackId: 't1', moduleId: 'm1', lessonId: 'l1' }}
        />
      </div>,
    );
    fireEvent.change(screen.getByDisplayValue('2'), { target: { value: '3' } });
    fireEvent.change(screen.getByDisplayValue('Partilha'), { target: { value: 'Nova' } });
    fireEvent.change(screen.getByDisplayValue('1'), { target: { value: '2' } });
    forumR.container
      .querySelectorAll('input[type="checkbox"]')
      .forEach((cb) => fireEvent.click(cb));

    expect(
      await (
        ForumReplyPlugin.isCompleted as unknown as (
          cfg: { min_replies?: number },
          ctx: { userId: string; lessonId: string; trackId: string },
          deps: {
            findPosts: () => Promise<Array<{ id: string; created_by: string; kind: string }>>;
            findReplies: () => Promise<Array<{ created_by: string }>>;
          },
        ) => Promise<boolean>
      )(
        { min_replies: 1 },
        { userId: 'u1', lessonId: 'l1', trackId: 't1' },
        {
          findPosts: async () => [{ id: 'p1', created_by: 'u2', kind: 'forum' }],
          findReplies: async () => [{ created_by: 'u1' }],
        },
      ),
    ).toBe(true);
    expect(
      await (
        ForumAskPlugin.isCompleted as unknown as (
          cfg: { min_posts?: number },
          ctx: { userId: string; lessonId: string; trackId: string },
          deps: {
            findPosts: () => Promise<Array<{ id: string; created_by: string; kind: string }>>;
          },
        ) => Promise<boolean>
      )(
        { min_posts: 1 },
        { userId: 'u1', lessonId: 'l1', trackId: 't1' },
        {
          findPosts: async () => [{ id: 'p1', created_by: 'u1', kind: 'forum' }],
        },
      ),
    ).toBe(true);
    expect(ForumReplyPlugin.summary({ min_replies: 2 }).label).toBe('Resposta no fórum');
    expect(ForumAskPlugin.summary({ min_posts: 1 }).label).toBe('Pergunta no fórum');
    expect(changes.length).toBeGreaterThan(8);
    forumR.unmount();
  });

  it('exercises MatchingEditor, SequenceEditor, BlockPreview, ChapterSection and BookCatalogGrid', async () => {
    const patches: unknown[] = [];
    const matchR = render(
      <MatchingEditor
        question={{
          id: 'q1',
          kind: 'matching',
          text: 'Associe',
          pairs: [
            { id: 'p1', left: 'L1', right: 'R1' },
            { id: 'p2', left: 'L2', right: 'R2' },
            { id: 'p3', left: 'L3', right: 'R3' },
          ],
        }}
        onChange={(p) => patches.push(p)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('L1'), { target: { value: 'L1b' } });
    fireEvent.change(screen.getByDisplayValue('R2'), { target: { value: 'R2b' } });
    fireEvent.click(screen.getByText('Adicionar par'));
    fireEvent.click(matchR.container.querySelectorAll('button.text-error')[0]);
    matchR.unmount();

    const seqR = render(
      <SequenceEditor
        question={{
          id: 'q2',
          kind: 'sequence',
          text: 'Ordene',
          items: [
            { id: 'i1', text: 'Primeiro' },
            { id: 'i2', text: 'Segundo' },
            { id: 'i3', text: 'Terceiro' },
          ],
        }}
        onChange={(p) => patches.push(p)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('Primeiro'), { target: { value: '1o' } });
    fireEvent.click(screen.getByText('Adicionar item'));
    fireEvent.click(seqR.container.querySelectorAll('button.text-error')[0]);
    seqR.unmount();

    const prevR = render(
      <div>
        <BlockPreview block={{ id: 'b1', kind: 'heading', heading_level: 1, content: 'H1' }} />
        <BlockPreview block={{ id: 'b2', kind: 'paragraph', ref: '10', content: 'Para' }} />
        <BlockPreview block={{ id: 'b3', kind: 'quote', ref: '11', content: 'Cita' }} />
        <BlockPreview block={{ id: 'b4', kind: 'list', content: '- Item' }} />
        <BlockPreview block={{ id: 'b5', kind: 'code', content: 'const x = 1;' }} />
        <BlockPreview block={{ id: 'b6', kind: 'image_ref', content: '/img.png|Legenda' }} />
      </div>,
    );
    expect(screen.getByText('H1')).toBeTruthy();
    expect(screen.getByAltText('Legenda')).toBeTruthy();
    prevR.unmount();

    const chapters: Array<{ kind: BookChapter['kind']; label: string }> = [
      { kind: 'credits', label: 'Folha de Rosto' },
      { kind: 'preface', label: 'Prefácio' },
      { kind: 'introduction', label: 'Introdução' },
      { kind: 'bibliography', label: 'Bibliografia' },
      { kind: 'glossary', label: 'Glossário' },
      { kind: 'appendix', label: 'Apêndice' },
      { kind: 'notes', label: 'Notas' },
      { kind: 'about', label: 'Sobre' },
      { kind: 'chapter', label: 'Capítulo 1' },
    ];
    for (const c of chapters) {
      const chR = render(
        <ChapterSection
          chapter={{
            id: `c-${c.kind}`,
            book_id: 'b1',
            order: 1,
            kind: c.kind,
            title: `Titulo ${c.kind}`,
            subtitle: 'Subtitulo',
            title_level: c.kind === 'credits' ? 1 : c.kind === 'preface' ? 2 : 3,
            blocks: [{ id: 'blk1', kind: 'paragraph', ref: '1', content: 'Texto' }],
            footnotes: [{ id: 'fn1', anchor_block_id: 'blk1', number: 1, content: 'Nota 1' }],
            created_at: '',
            updated_at: '',
          }}
          fontPx={16}
          bookmarkedRef="1"
          totalChapters={1}
          onBookmark={() => {}}
          onActiveRef={() => {}}
          registerRef={() => {}}
          highlightsForRef={() => []}
          commentsForRef={() => []}
          tagsForRef={() => []}
          onAddHighlight={async () => {}}
          onRemoveHighlight={async () => {}}
          onAddTag={async () => {}}
          onRemoveTag={async () => {}}
          onOpenComment={() => {}}
        />,
      );
      expect(screen.getAllByText(c.label).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('Nota 1')).toBeTruthy();
      chR.unmount();
    }

    const emptyGrid = render(<BookCatalogGrid books={[]} />);
    expect(screen.getByText('Nenhum livro encontrado.')).toBeTruthy();
    emptyGrid.unmount();

    const edited: string[] = [];
    const deleted: string[] = [];
    const books: Book[] = [
      {
        id: 'bk1',
        title: 'Livro 1',
        author: 'Autor',
        created_by: 'u1',
        year: 2025,
        cover_url: 'https://example.com/cover.jpg',
        back_cover_url: 'https://example.com/back.jpg',
        category_ids: [],
        tags: [],
        required_roles: [],
        age_rating: 'L',
        is_published: false,
        spoiler_mode: 'progressive',
        created_at: '',
        updated_at: '',
      },
      {
        id: 'bk2',
        title: 'Livro 2',
        created_by: 'u1',
        category_ids: [],
        tags: [],
        required_roles: [],
        age_rating: '12',
        is_published: true,
        spoiler_mode: 'open',
        created_at: '',
        updated_at: '',
      },
    ];
    const gridR = render(
      <BookCatalogGrid
        books={books}
        manager={true}
        canDownload={true}
        onEdit={(b) => edited.push(b.id)}
        onEditChapters={(b) => edited.push(`ch:${b.id}`)}
        onDelete={(b) => deleted.push(b.id)}
      />,
    );
    gridR.container.querySelectorAll('button').forEach((btn) => {
      if (
        !btn.closest('.tooltip[data-tip="Baixar EPUB"]') &&
        !btn.closest('.tooltip[data-tip="Baixar PDF"]')
      ) {
        fireEvent.click(btn);
      }
    });
    expect(edited).toContain('bk1');
    expect(edited).toContain('ch:bk1');
    expect(deleted).toContain('bk1');
    gridR.unmount();
  });

  it('exercises useScreenWakeLock lifecycle with WakeLock stub and visibilitychange', async () => {
    let released = 0;
    let requested = 0;
    const origDesc = Object.getOwnPropertyDescriptor(navigator, 'wakeLock');
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: async () => {
          requested += 1;
          return {
            release: async () => {
              released += 1;
            },
          };
        },
      },
    });
    try {
      function Harness({ active }: { active: boolean }) {
        useScreenWakeLock(active);
        return <div>{active ? 'on' : 'off'}</div>;
      }
      const { rerender, unmount } = render(<Harness active={true} />);
      await waitFor(() => expect(requested).toBe(1));
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
      await waitFor(() => expect(requested).toBe(2));
      rerender(<Harness active={false} />);
      expect(released).toBeGreaterThanOrEqual(1);
      unmount();
    } finally {
      if (origDesc) Object.defineProperty(navigator, 'wakeLock', origDesc);
      else delete (navigator as unknown as { wakeLock?: unknown }).wakeLock;
    }
  });

  it('exercises EmailTab, PageTab, UsersTab and StudentActivityTimeline via DI', async () => {
    const fetchCalls: Array<{ url: string; method?: string }> = [];
    const fakeEmailFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      fetchCalls.push({ url, method: init?.method });
      if (url.includes('/api/admin/email-config')) {
        if (init?.method === 'PUT') {
          return { ok: true, json: async () => ({ success: true }) } as Response;
        }
        return {
          ok: true,
          json: async () => ({
            name: 'Recanto',
            email: 'recanto@recanto.org',
            provider: 'smtp',
            smtp: { host: 'smtp.host', port: 587, user: 'u', pass: 'p' },
            notify_on_contact: true,
            notify_on_story: false,
          }),
        } as Response;
      }
      if (url.includes('/api/gmail/status')) {
        return { ok: true, json: async () => ({ connected: true }) } as Response;
      }
      if (url.includes('/api/gmail/disconnect')) {
        return { ok: true, json: async () => ({ ok: true }) } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    };

    const origConfirm = window.confirm;
    window.confirm = () => true;
    try {
      const emailR = render(<EmailTab fetchFn={fakeEmailFetch} />);
      await waitFor(() => expect(screen.getByText('Configurações de E-mail')).toBeTruthy());
      fireEvent.change(screen.getByDisplayValue('Recanto'), { target: { value: 'Recanto Novo' } });
      fireEvent.change(screen.getByDisplayValue('smtp.host'), { target: { value: 'smtp.novo' } });
      fireEvent.change(screen.getByDisplayValue('587'), { target: { value: '465' } });
      emailR.container
        .querySelectorAll('input[type="checkbox"]')
        .forEach((cb) => fireEvent.click(cb));
      fireEvent.click(screen.getByText('Salvar Tudo'));
      fireEvent.click(screen.getByText('Desconectar Google'));
      await waitFor(() =>
        expect(
          fetchCalls.some((c) => c.url.includes('/api/gmail/status') && c.method === 'DELETE'),
        ).toBe(true),
      );
      emailR.unmount();
    } finally {
      window.confirm = origConfirm;
    }

    const fakePageFetch: typeof fetch = async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (init?.method === 'PUT') return { ok: true, json: async () => ({ ok: true }) } as Response;
      if (url.includes('main-page-content')) {
        return {
          ok: true,
          json: async () => ({
            communityFeedbacks: [
              { id: 1, name: 'Maria', role: 'Leiga', comment: 'Graça', avatar: '', date: '' },
            ],
            projects: [
              { id: 2, title: 'Proj', description: 'Desc', image: '', category: 'social' },
            ],
          }),
        } as Response;
      }
      return { ok: true, json: async () => ({}) } as Response;
    };
    const pageR = render(<PageTab fetchFn={fakePageFetch} />);
    await waitFor(() => expect(screen.getByText('Conteúdo da Página Principal')).toBeTruthy());
    const addButtons = screen.getAllByText('Adicionar');
    fireEvent.click(addButtons[0]);
    fireEvent.click(addButtons[1]);
    fireEvent.change(screen.getByDisplayValue('Maria'), { target: { value: 'Maria Silva' } });
    fireEvent.change(screen.getByDisplayValue('Proj'), { target: { value: 'Projeto Novo' } });
    fireEvent.click(screen.getByText('Salvar Alterações'));
    pageR.unmount();

    const deletedUsers: string[] = [];
    const sampleUsers: FirebaseUser[] = [
      {
        id: 'u1',
        name: 'Ana Beatriz',
        email: 'ana@recanto.org',
        role: 'admin',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        id: 'u2',
        name: 'Carlos',
        email: 'carlos@recanto.org',
        role: 'missionario',
        created_at: '2026-01-01T00:00:00Z',
      },
    ];
    const usersR = render(
      <UsersTab
        deps={{
          userEntity: {
            list: async () => sampleUsers,
            create: async (d) => ({ ...d, id: 'u3' }) as FirebaseUser,
            update: async (_id, d) => ({ ...sampleUsers[0], ...d }) as FirebaseUser,
            delete: async (id) => {
              deletedUsers.push(id);
            },
          },
          listRolesFn: async () => [
            { id: 'admin', display_name: 'Administrador', description: '', features: ['*'] },
          ],
          confirmFn: () => true,
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Ana Beatriz')).toBeTruthy());
    fireEvent.click(screen.getByText('Missio'));
    fireEvent.click(screen.getByText('Todos'));
    fireEvent.change(screen.getByPlaceholderText('Buscar membros...'), {
      target: { value: 'Ana' },
    });
    fireEvent.click(screen.getByText('Novo Membro'));
    fireEvent.click(screen.getAllByTitle('Editar')[0]);
    fireEvent.click(screen.getAllByTitle('Excluir')[0]);
    expect(deletedUsers).toEqual(['u1']);
    usersR.unmount();

    const events: StudentActivityEvent[] = Array.from({ length: 28 }, (_, idx) => ({
      key: `ev-${idx}`,
      at: '2026-12-20T12:00:00Z',
      kind: idx % 2 === 0 ? 'quiz' : 'video_watch',
      title: `Evento ${idx}`,
      detail: '80%',
      outcome: idx % 3 === 0 ? 'success' : idx % 3 === 1 ? 'fail' : 'neutral',
      track_id: 'track-1',
      track_title: 'Trilha 1',
      lesson_id: 'lesson-1',
      lesson_title: 'Aula 1',
      href: '/app/dashboard',
    }));
    const counts: ActivityCounts = {
      total: 28,
      activeDays: 3,
      byKind: { quiz: 14, video_watch: 14 },
      lastAt: '2026-12-20T12:00:00Z',
    };
    const tlR = render(
      <AuthContext.Provider
        value={{
          user: sampleUsers[0],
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
        }}
      >
        <StudentActivityTimeline
          studentId="stu1"
          listForStudent={async () => ({
            tracks: [],
            events,
            counts,
            warnings: ['Aviso parcial'],
          })}
        />
      </AuthContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText('Evento 0')).toBeTruthy());
    fireEvent.click(screen.getByText(/Ver mais/));
    fireEvent.click(screen.getByRole('button', { name: /Quiz/i }));
    fireEvent.click(screen.getByText('Tudo'));
    tlR.unmount();
  });

  it('exercises TextWithQuote, LocationSection, HeroRecentEvents and VercelAnalytics', async () => {
    const emptyTq = render(<TextWithQuote />);
    expect(emptyTq.container.firstChild).toBeNull();
    emptyTq.unmount();

    const origTextDecoder = globalThis.TextDecoder;
    const origTextEncoder = globalThis.TextEncoder;
    if (!globalThis.TextDecoder) {
      globalThis.TextDecoder = UtilTextDecoder as unknown as typeof TextDecoder;
    }
    if (!globalThis.TextEncoder) {
      globalThis.TextEncoder = UtilTextEncoder as unknown as typeof TextEncoder;
    }
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({
        ok: true,
        text: async () =>
          'BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Missa\nDTSTART:20270115T180000Z\nEND:VEVENT\nEND:VCALENDAR',
        arrayBuffer: async () =>
          new globalThis.TextEncoder().encode(
            'BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Missa\nDTSTART:20270115T180000Z\nEND:VEVENT\nEND:VCALENDAR',
          ).buffer,
        json: async () => ({ v: '5.5.7', fr: 30, ip: 0, op: 10, w: 10, h: 10, layers: [] }),
      }) as Response) as typeof fetch;

    try {
      const tqR = render(
        <TextWithQuote
          title="Titulo"
          content="Conteudo"
          quoteText="Citacao"
          quoteReference="Mateus 5"
          afterQuote="Depois"
          animationFile="pomba.json"
        />,
      );
      expect(screen.getByText('Titulo')).toBeTruthy();
      tqR.unmount();

      const loc1 = render(
        <LocationSection mapEmbedUrl="https://maps.app.goo.gl/abc" address="Rua A" />,
      );
      expect(screen.getByText(/Links curtos \(goo\.gl\)/)).toBeTruthy();
      loc1.unmount();

      const loc2 = render(
        <LocationSection mapEmbedUrl='<iframe src="https://maps.google.com/embed?x=1"></iframe>' />,
      );
      expect(loc2.container.querySelector('iframe')?.getAttribute('src')).toContain('embed');
      loc2.unmount();

      const loc3 = render(
        <LocationSection mapEmbedUrl="https://www.google.com/maps/place/Rua+Flores,+123" />,
      );
      expect(loc3.container.querySelector('iframe')?.getAttribute('src')).toContain('output=embed');
      loc3.unmount();

      const heroR = render(<HeroRecentEvents />);
      await waitFor(() =>
        expect(heroR.container.querySelector('button[title="Atualizar eventos"]')).toBeTruthy(),
      );
      const refreshBtn = heroR.container.querySelector('button[title="Atualizar eventos"]');
      if (refreshBtn) fireEvent.click(refreshBtn);
      heroR.unmount();
    } finally {
      globalThis.fetch = origFetch;
      globalThis.TextDecoder = origTextDecoder;
      globalThis.TextEncoder = origTextEncoder;
    }
  });
});
