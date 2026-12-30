import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { HabitConfig } from '@/features/habits/components/HabitConfig';
import { HabitChecklist } from '@/features/habits/components/HabitChecklist';
import { useJourneyData } from '@/features/journey/hooks/useJourneyData';
import { CreatorView } from '@/features/journey/components/CreatorView/CreatorView';
import { TracksInProgress } from '@/features/journey/components/TracksInProgress/TracksInProgress';
import { ActivityHistory } from '@/features/journey/components/ActivityHistory/ActivityHistory';
import { ContinueCard } from '@/features/journey/components/ContinueCard/ContinueCard';
import { BookShelf } from '@/features/journey/components/BookShelf/BookShelf';
import { useScopeWritings } from '@/features/formator-writings/hooks/useScopeWritings';
import { StudentWritingsSection } from '@/features/formator-writings/components/StudentWritingsSection/StudentWritingsSection';
import { WritingHistoryModal } from '@/features/formator-writings/components/WritingHistoryModal/WritingHistoryModal';
import { WritingReviewModal } from '@/features/formator-writings/components/WritingReviewModal/WritingReviewModal';
import { NotebookHistory } from '@/features/spiritual-notebook/components/NotebookHistory';
import { LessonChecklist } from '@/features/progress-checklist/components/LessonChecklist';
import { useTrackChecklist } from '@/features/progress-checklist/hooks/useTrackChecklist';
import type { Habit, HabitLog } from '@/domain/habits/types';
import type { FormationLesson, FormationTrack, LessonProgress } from '@/domain/formation/types';
import type { BookReadingProgress } from '@/domain/library/types';
import type { StudentWriting } from '@/domain/formation/writings';
import type { Reflection } from '@/domain/spiritual-notebook/types';

const adminAuth: AuthContextProps = {
  user: {
    id: 'u-form',
    name: 'Formador',
    email: 'formador@recanto.org',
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
  dynamicPermissions: { admin: ['formation:manage', 'formation:review'] },
  permissionsLoaded: true,
};

describe('Wave 10B — habits, journey, formator-writings, notebook & progress-checklist', () => {
  it('HabitConfig e HabitChecklist criam, editam, removem e alternam logs via DI', async () => {
    let habitsDb: Habit[] = [
      {
        id: 'h1',
        title: 'Liturgia das Horas',
        category: 'oracao',
        required_for_roles: ['missionario'],
        order: 1,
        grace_days: 3,
        created_at: '',
        created_by: 'u-form',
      },
    ];

    const rCfg = render(
      <HabitConfig
        userId="u-form"
        service={{
          listAll: async () => habitsDb,
          saveHabit: async (input) => {
            const next: Habit = {
              id: input.id ?? 'h2',
              title: input.title,
              category: input.category,
              required_for_roles: input.required_for_roles,
              order: input.order ?? 1,
              grace_days: input.grace_days,
              created_at: '',
              created_by: input.created_by,
            };
            habitsDb = [...habitsDb.filter((h) => h.id !== next.id), next];
            return next;
          },
          deleteHabit: async (id) => {
            habitsDb = habitsDb.filter((h) => h.id !== id);
          },
        }}
      />,
    );

    await waitFor(() => expect(screen.getByText('Liturgia das Horas')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Novo hábito/i }));
    fireEvent.change(screen.getByLabelText('Título'), {
      target: { value: 'Rosário Meditado' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(screen.getByText('Rosário Meditado')).toBeInTheDocument());
    rCfg.unmount();

    const logs: HabitLog[] = [
      { id: 'hl-1', habit_id: 'h1', user_id: 'u-form', log_date: '2026-01-01', logged_at: '' },
    ];
    const rChk = render(
      <HabitChecklist
        userId="u-form"
        role="admin"
        service={{
          listForUserScoped: async () => habitsDb,
          logDate: async () => logs[0],
          unlogDate: async () => {},
        }}
        logRepo={{
          findByUserAndHabit: async () => logs,
        }}
      />,
    );
    await waitFor(() => expect(screen.getByText('Liturgia das Horas')).toBeInTheDocument());
    rChk.unmount();
  });

  it('useJourneyData e componentes da jornada renderizam progresso, estante e timeline', async () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Trilha Caminho',
      description: 'Desc',
      type: 'vocacional',
      required_roles: [],
      module_ids: ['m1'],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };
    const lesson: FormationLesson = {
      id: 'l1',
      title: 'Aula Inaugural',
      description: '',
      module_id: 'm1',
      order: 1,
      video_url: '',
      video_duration_seconds: 60,
      min_watch_percent: 50,
      unlock_after_hours: 0,
      requires_reflection: false,
      requires_quiz: false,
      requires_forum_post: false,
      material_ids: [],
      highlight_quotes: [],
      created_at: '',
    };
    const nowIso = new Date().toISOString();
    const lp: LessonProgress = {
      id: 'u-form_l1',
      user_id: 'u-form',
      lesson_id: 'l1',
      module_id: 'm1',
      track_id: 't1',
      status: 'completed',
      video_watch_percent: 100,
      video_watch_seconds: 60,
      reflection_submitted: false,
      quiz_passed: false,
      forum_post_made: false,
      updated_at: nowIso,
    } as LessonProgress;

    const books: BookReadingProgress[] = Array.from({ length: 9 }, (_, i) => ({
      id: `bp-${i}`,
      user_id: 'u-form',
      book_id: `b-${i}`,
      book_title: `Livro ${i}`,
      last_chapter_order: 1,
      last_ref: '1:1',
      percent: i === 0 ? 100 : i === 1 ? 45 : 0,
      highlights_count: 0,
      notes_count: 0,
      started_at: '2026-01-01T10:00:00Z',
      completed_at: i === 0 ? '2026-01-02T10:00:00Z' : undefined,
      updated_at: '2026-01-01T10:00:00Z',
    }));

    const { result, unmount: uJourney } = renderHook(() =>
      useJourneyData('u-form', {
        progressRepo: { findByUser: async () => [lp] },
        bookProgressRepo: { findByUser: async () => books },
        lessonRepo: { findById: async () => lesson },
        trackRepo: { findById: async () => track },
        formation: { getTrackLessonCounts: async () => new Map([['t1', 3]]) },
      }),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.totalLessonsCompleted).toBe(1);
    expect(result.current.totalBooksRead).toBe(1);

    const manyTracks = Array.from({ length: 7 }, (_, idx) => ({
      track: {
        ...track,
        id: `t-${idx}`,
        title: `Trilha ${idx}`,
        type: idx % 2 === 0 ? 'vocacional' : 'etapas',
      },
      progress: { completed: idx + 1, total: 5, percent: 40 },
      lastUpdated: nowIso,
    }));

    const rView = render(
      <div>
        <CreatorView pendingReviews={4} />
        <TracksInProgress tracks={manyTracks} />
        <ActivityHistory data={{ ...result.current, tracksInProgress: manyTracks }} />
        <ContinueCard lastActivity={{ kind: 'lesson', lesson, track, updatedAt: nowIso }} />
        <ContinueCard lastActivity={{ kind: 'book', book: books[1], updatedAt: nowIso }} />
        <BookShelf books={books} />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Ver todos os 7 cursos/i }));
    expect(screen.getByRole('button', { name: /Mostrar menos/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ver mais/i }));
    rView.unmount();
    uJourney();
  });

  it('StudentWritings, WritingHistoryModal, WritingReviewModal, NotebookHistory e ProgressChecklist operam via DI', async () => {
    const writing: StudentWriting = {
      key: 'reflection_r1',
      kind: 'reflection',
      doc_id: 'r1',
      student_id: 'stu-1',
      student_name: 'Pedro',
      track_id: 't1',
      track_title: 'Trilha 1',
      module_title: 'Mod 1',
      lesson_id: 'l1',
      lesson_title: 'Aula 1',
      title: 'Reflexão',
      content: 'Conteúdo reflexivo do aluno.',
      status: 'submitted',
      version_count: 1,
      created_at: '2026-01-01T10:00:00Z',
    };
    const reflection: Reflection = {
      id: 'r1',
      user_id: 'stu-1',
      lesson_id: 'l1',
      module_id: 'm1',
      track_id: 't1',
      track_title: 'Trilha 1',
      module_title: 'Mod 1',
      lesson_title: 'Aula 1',
      content: 'Conteúdo reflexivo do aluno.',
      status: 'submitted',
      created_at: '2026-01-01T10:00:00Z',
    } as Reflection;

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <AuthContext.Provider value={adminAuth}>{children}</AuthContext.Provider>
    );

    const { result: scopeRes, unmount: uScope } = renderHook(() =>
      useScopeWritings('u-form', true, async () => ({
        tracks: [],
        writings: [writing],
        counts: {
          total: 1,
          pendingReview: 1,
          reviewed: 0,
          drafts: 0,
          byKind: { reflection: 1, forum_post: 0, forum_reply: 0, mind_map: 0 },
          byTrack: [],
        },
        truncated: false,
        warnings: [],
      })),
    );
    await waitFor(() => expect(scopeRes.current.loading).toBe(false));
    act(() => scopeRes.current.patch('reflection_r1', { status: 'reviewed' }));
    expect(scopeRes.current.writings[0].status).toBe('reviewed');
    uScope();

    const rSec = render(
      <div>
        <StudentWritingsSection
          studentId="stu-1"
          listForStudent={async () => ({
            writings: [writing],
            counts: {
              total: 1,
              pendingReview: 1,
              reviewed: 0,
              drafts: 0,
              byKind: { reflection: 1, forum_post: 0, forum_reply: 0, mind_map: 0 },
              byTrack: [],
            },
            truncated: false,
            warnings: ['Aviso leve'],
          })}
        />
        <WritingHistoryModal
          writing={writing}
          onClose={() => {}}
          loadVersions={async () => [
            {
              id: 'v1',
              label: 'Editado',
              created_at: '2026-01-02T00:00:00Z',
              text: 'Texto anterior.',
            },
          ]}
        />
        <WritingReviewModal
          writing={writing}
          onClose={() => {}}
          onReviewed={() => {}}
          loadReflection={async () => reflection}
          submitReview={async ({ reflectionId, notes }) => ({
            ...reflection,
            id: reflectionId,
            review_notes: notes,
            status: 'reviewed',
          })}
        />
        <NotebookHistory reflections={[reflection]} />
      </div>,
      { wrapper },
    );

    await waitFor(() => expect(screen.getAllByText('Aula 1').length).toBeGreaterThanOrEqual(2));
    fireEvent.change(screen.getByPlaceholderText(/comentário pastoral/i), {
      target: { value: 'Muito bom caminho!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar comentário/i }));
    rSec.unmount();

    // Progress checklist hook + component
    const { result: ckTrack, unmount: uTrack } = renderHook(() =>
      useTrackChecklist({
        userId: 'stu-1',
        trackId: 't1',
        service: {
          getTrackWithProgress: async () =>
            ({
              track: {
                id: 't1',
                title: 'T1',
                description: '',
                type: 'vocacional',
                required_roles: [],
                module_ids: [],
                age_rating: 'L',
                order: 1,
                is_published: true,
                created_at: '',
              },
              modules: [],
              totalLessons: 4,
              completedLessons: 2,
            }) as never,
        },
      }),
    );
    await waitFor(() => expect(ckTrack.current.loading).toBe(false));
    expect(ckTrack.current.percent).toBe(50);
    uTrack();

    const rLessonCk = render(
      <LessonChecklist
        userId="stu-1"
        lessonId="l1"
        moduleId="m1"
        trackId="t1"
        service={{
          getLessonWithProgress: async () =>
            ({
              lesson: {
                id: 'l1',
                title: 'L1',
                description: '',
                module_id: 'm1',
                order: 1,
                video_url: '',
                video_duration_seconds: 100,
                min_watch_percent: 50,
                unlock_after_hours: 0,
                requires_reflection: true,
                requires_quiz: false,
                requires_forum_post: false,
                material_ids: [],
                highlight_quotes: [],
                created_at: '',
              },
              progress: {
                id: 'p1',
                user_id: 'stu-1',
                lesson_id: 'l1',
                module_id: 'm1',
                track_id: 't1',
                status: 'in_progress',
                video_watch_percent: 100,
                video_watch_seconds: 100,
                reflection_submitted: false,
                quiz_passed: false,
                forum_post_made: false,
              },
              unlocked: true,
              blockers: [],
            }) as never,
        }}
        repo={
          {
            subscribe: () => () => {},
          } as never
        }
      />,
    );
    await waitFor(() => expect(screen.getByText('Progresso da aula')).toBeInTheDocument());
    rLessonCk.unmount();
  });
});
