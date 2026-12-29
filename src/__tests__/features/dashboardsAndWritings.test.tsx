import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import DashboardLayout from '@/features/dashboard/components/DashboardLayout';
import Sidebar from '@/features/dashboard/components/Sidebar';
import { StudentsTable } from '@/features/formator-dashboard/components/StudentsTable';
import { StudentSummaryHeader } from '@/features/formator-dashboard/components/StudentSummaryHeader';
import { TrackCompletionChart } from '@/features/formator-dashboard/components/TrackCompletionChart';
import { ActivityMixChart } from '@/features/formator-dashboard/components/ActivityMixChart';
import { ActivityWeeksChart } from '@/features/formator-dashboard/components/ActivityWeeksChart';
import { useScopeWritings } from '@/features/formator-writings/hooks/useScopeWritings';
import { useStudentWritings } from '@/features/formator-writings/hooks/useStudentWritings';
import { useWritingsFilters } from '@/features/formator-writings/hooks/useWritingsFilters';
import { WritingsFilters } from '@/features/formator-writings/components/WritingsFilters/WritingsFilters';
import { WritingHistoryModal } from '@/features/formator-writings/components/WritingHistoryModal/WritingHistoryModal';
import { WritingReviewModal } from '@/features/formator-writings/components/WritingReviewModal/WritingReviewModal';
import { StudentWritingsSection } from '@/features/formator-writings/components/StudentWritingsSection/StudentWritingsSection';
import { StudentActivityTimeline } from '@/features/formator-writings/components/StudentActivityTimeline/StudentActivityTimeline';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { FormationTrack } from '@/domain/formation/types';
import type { StudentWriting } from '@/domain/formation/writings';
import type { Reflection } from '@/domain/spiritual-notebook/types';

const mockAuth: AuthContextProps = {
  user: {
    id: 'u1',
    uid: 'u1',
    email: 'maria@test.com',
    name: 'Maria Formadora',
    role: 'missionario',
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

describe('Dashboard, Formator Dashboard & Formator Writings Features', () => {
  it('DashboardLayout e Sidebar renderizam rotas autorizadas e conteúdo filho', () => {
    render(
      <AuthContext.Provider value={mockAuth}>
        <DashboardLayout>
          <div>Conteúdo Interno</div>
        </DashboardLayout>
        <Sidebar />
      </AuthContext.Provider>,
    );

    expect(screen.getByText('Conteúdo Interno')).toBeInTheDocument();
    expect(screen.getAllByText('Recanto Digital').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('Editar Perfil').length).toBeGreaterThanOrEqual(1);
  });

  it('StudentsTable, StudentSummaryHeader, TrackCompletionChart, ActivityMixChart e ActivityWeeksChart renderizam', () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Carisma Vivo',
      description: '',
      type: 'vocacional',
      required_roles: [],
      module_ids: [],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };
    const nowIso = new Date().toISOString();

    render(
      <div>
        <StudentSummaryHeader
          name="Lucas"
          email="lucas@test.com"
          completedLessons={3}
          totalLessons={6}
          lastActivityAt={nowIso}
          activeDays={4}
          pendingReviews={1}
        />
        <StudentsTable
          students={[
            {
              user: {
                id: 's1',
                name: 'Lucas',
                email: 'lucas@test.com',
                role: 'recantiano',
                created_at: '',
              },
              trackIds: ['t1'],
              totalLessonsCompleted: 3,
              totalLessonsTouched: 4,
              lastActivityAt: nowIso,
            },
          ]}
          lessonCountByTrack={new Map([['t1', 6]])}
          trackTitleById={new Map([['t1', 'Carisma Vivo']])}
        />
        <TrackCompletionChart
          byTrack={[
            {
              track,
              studentCount: 2,
              completedLessons: 3,
              touchedLessons: 4,
              totalLessons: 6,
              rate: 50,
            },
          ]}
          selectedTrackId="t1"
          onSelectTrack={() => {}}
        />
        <ActivityMixChart
          counts={{
            total: 3,
            activeDays: 2,
            lastAt: nowIso,
            byKind: {
              video_watch: 2,
              reflection: 1,
            },
          }}
        />
        <ActivityWeeksChart
          events={[
            {
              key: 'video_watch:ev1',
              kind: 'video_watch',
              at: nowIso,
              track_id: 't1',
              track_title: 'Carisma Vivo',
              lesson_id: 'l1',
              lesson_title: 'Aula 1',
              title: 'Assistiu vídeo',
              outcome: 'success',
              href: '/app/dashboard/formation/t1',
            },
          ]}
        />
      </div>,
    );

    expect(screen.getAllByText('Lucas').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Carisma Vivo')).toBeInTheDocument();
    expect(screen.getByText('Tipos de atividade')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Aluno/i }));
  });

  it('hooks e modais de formator-writings operam via DI e filtros', async () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Caminho I',
      description: '',
      type: 'vocacional',
      required_roles: [],
      module_ids: [],
      age_rating: 'L',
      order: 1,
      is_published: true,
      created_at: '',
    };
    const writing: StudentWriting = {
      key: 'refl_r1',
      doc_id: 'r1',
      kind: 'reflection',
      student_id: 's1',
      student_name: 'Pedro',
      track_id: 't1',
      track_title: 'Caminho I',
      lesson_id: 'l1',
      lesson_title: 'Aula 1',
      content: 'Reflexão sincera sobre o perdão.',
      status: 'submitted',
      version_count: 0,
      created_at: '2025-02-01T10:00:00Z',
    };
    const refl: Reflection = {
      id: 'r1',
      user_id: 's1',
      lesson_id: 'l1',
      lesson_title: 'Aula 1',
      module_title: 'M1',
      track_id: 't1',
      track_title: 'Caminho I',
      content: 'Reflexão sincera sobre o perdão.',
      status: 'submitted',
      created_at: '2025-02-01T10:00:00Z',
      updated_at: '2025-02-01T10:00:00Z',
    };
    const counts = {
      total: 1,
      pendingReview: 1,
      reviewed: 0,
      drafts: 0,
      byKind: { reflection: 1, forum_post: 0, forum_reply: 0, mind_map: 0 },
      byTrack: [{ track_id: 't1', track_title: 'Caminho I', total: 1, pending: 1 }],
    };

    const scopeHook = renderHook(() =>
      useScopeWritings('u1', false, async () => ({
        tracks: [track],
        writings: [writing],
        counts,
        truncated: false,
        warnings: [],
      })),
    );
    await waitFor(() => expect(scopeHook.result.current.loading).toBe(false));
    expect(scopeHook.result.current.writings).toHaveLength(1);
    act(() => {
      scopeHook.result.current.patch('refl_r1', { status: 'reviewed' });
    });
    expect(scopeHook.result.current.writings[0].status).toBe('reviewed');

    const studentHook = renderHook(() =>
      useStudentWritings('u1', false, 's1', async () => ({
        writings: [writing],
        counts,
        truncated: false,
        warnings: [],
      })),
    );
    await waitFor(() => expect(studentHook.result.current.loading).toBe(false));
    expect(studentHook.result.current.writings).toHaveLength(1);

    const filtHook = renderHook(() => useWritingsFilters([writing]));
    act(() => filtHook.result.current.setSearch('perdão'));
    expect(filtHook.result.current.filtered).toHaveLength(1);
    act(() => filtHook.result.current.setStatusFilter('reviewed'));
    expect(filtHook.result.current.filtered).toHaveLength(0);

    const nowIso = new Date().toISOString();
    render(
      <AuthContext.Provider value={mockAuth}>
        <WritingsFilters
          tracks={[track]}
          trackFilter="all"
          onTrackFilter={() => {}}
          kindFilter="all"
          onKindFilter={() => {}}
          statusFilter="all"
          onStatusFilter={() => {}}
          search=""
          onSearch={() => {}}
          from=""
          onFrom={() => {}}
          to=""
          onTo={() => {}}
        />
        <WritingHistoryModal
          writing={writing}
          onClose={() => {}}
          loadVersions={async () => [
            {
              id: 'v1',
              created_at: '2025-01-31T10:00:00Z',
              label: 'v1',
              text: 'Texto anterior.',
            },
          ]}
        />
        <WritingReviewModal
          writing={writing}
          onClose={() => {}}
          onReviewed={() => {}}
          loadReflection={async () => refl}
          submitReview={async ({ notes }) => ({ ...refl, status: 'reviewed', review_notes: notes })}
        />
        <StudentWritingsSection
          studentId="s1"
          listForStudent={async () => ({
            writings: [writing],
            counts,
            truncated: false,
            warnings: [],
          })}
        />
        <StudentActivityTimeline
          studentId="s1"
          listForStudent={async () => ({
            tracks: [track],
            events: [
              {
                key: 'video_watch:e1',
                kind: 'video_watch',
                at: nowIso,
                track_id: 't1',
                track_title: 'Caminho I',
                lesson_id: 'l1',
                lesson_title: 'Aula 1',
                title: 'Viu vídeo',
                outcome: 'success',
                href: '/app/dashboard/formation/t1',
              },
            ],
            counts: {
              total: 1,
              activeDays: 1,
              lastAt: nowIso,
              byKind: {
                video_watch: 1,
              },
            },
            warnings: [],
          })}
        />
      </AuthContext.Provider>,
    );

    await waitFor(() =>
      expect(screen.getAllByText(/Histórico de edições/i).length).toBeGreaterThanOrEqual(1),
    );
    await waitFor(() =>
      expect(screen.getAllByText(/Reflexão sincera sobre o perdão/i).length).toBeGreaterThanOrEqual(
        1,
      ),
    );
  });
});
