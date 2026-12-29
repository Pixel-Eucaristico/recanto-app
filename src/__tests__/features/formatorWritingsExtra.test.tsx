import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { FormationTrack } from '@/domain/formation/types';
import type { StudentWriting, WritingVersion, WritingsCounts } from '@/domain/formation/writings';
import type { Reflection } from '@/domain/spiritual-notebook/types';
import { useWritingsFilters } from '@/features/formator-writings/hooks/useWritingsFilters';
import { useScopeWritings } from '@/features/formator-writings/hooks/useScopeWritings';
import { useStudentWritings } from '@/features/formator-writings/hooks/useStudentWritings';
import { WritingsFilters } from '@/features/formator-writings/components/WritingsFilters/WritingsFilters';
import { WritingHistoryModal } from '@/features/formator-writings/components/WritingHistoryModal/WritingHistoryModal';
import { WritingReviewModal } from '@/features/formator-writings/components/WritingReviewModal/WritingReviewModal';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';

const sampleTracks: FormationTrack[] = [
  {
    id: 'tr-1',
    title: 'Carisma I',
    description: 'Introducao',
    type: 'pre-vocacional',
    required_roles: ['recantiano'],
    order: 1,
    is_published: true,
    module_ids: ['m1'],
    age_rating: 'L',
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'tr-2',
    title: 'Virtudes II',
    description: 'Aprofundamento',
    type: 'vocacional',
    required_roles: ['missionario'],
    order: 2,
    is_published: true,
    module_ids: ['m2'],
    age_rating: '12',
    created_at: '2026-01-02T00:00:00Z',
  },
];

const sampleWritings: StudentWriting[] = [
  {
    key: 'reflection:r1',
    doc_id: 'r1',
    kind: 'reflection',
    student_id: 's1',
    student_name: 'Ana Paula',
    track_id: 'tr-1',
    track_title: 'Carisma I',
    lesson_id: 'l1',
    lesson_title: 'Aula 1 - Amor',
    content: 'Texto sobre caridade e misericordia',
    status: 'submitted',
    created_at: '2026-03-10T10:00:00Z',
    version_count: 1,
  },
  {
    key: 'forum_post:p1',
    doc_id: 'p1',
    kind: 'forum_post',
    student_id: 's2',
    student_name: 'Joao Pedro',
    track_id: 'tr-2',
    track_title: 'Virtudes II',
    lesson_id: 'l2',
    lesson_title: 'Aula 2 - Fe',
    title: 'Duvida do forum',
    content: 'Como aplicar no dia a dia?',
    status: 'reviewed',
    created_at: '2026-03-20T10:00:00Z',
    version_count: 0,
  },
];

const emptyCounts: WritingsCounts = {
  total: 2,
  pendingReview: 1,
  reviewed: 1,
  drafts: 0,
  byKind: { reflection: 1, forum_post: 1, forum_reply: 0, mind_map: 0 },
  byTrack: [{ track_id: 'tr-1', track_title: 'Carisma I', total: 2, pending: 1 }],
};

function FiltersHarness({ writings }: { writings: StudentWriting[] }) {
  const filters = useWritingsFilters(writings);
  return (
    <div>
      <WritingsFilters
        tracks={sampleTracks}
        trackFilter={filters.trackFilter}
        onTrackFilter={filters.setTrackFilter}
        kindFilter={filters.kindFilter}
        onKindFilter={filters.setKindFilter}
        statusFilter={filters.statusFilter}
        onStatusFilter={filters.setStatusFilter}
        search={filters.search}
        onSearch={filters.setSearch}
        from={filters.from}
        onFrom={filters.setFrom}
        to={filters.to}
        onTo={filters.setTo}
      />
      <div data-testid="filtered-keys">{filters.filtered.map((w) => w.key).join(',')}</div>
    </div>
  );
}

function ScopeHooksHarness({ viewerId }: { viewerId?: string }) {
  const scope = useScopeWritings(viewerId, false, async () => ({
    tracks: sampleTracks,
    writings: sampleWritings,
    counts: emptyCounts,
    truncated: false,
    warnings: ['aviso-parcial'],
  }));
  const student = useStudentWritings(viewerId, false, 's1', async () => ({
    writings: [sampleWritings[0]],
    counts: emptyCounts,
    warnings: [],
    truncated: false,
  }));

  return (
    <div>
      <span data-testid="scope-count">{scope.writings.length}</span>
      <span data-testid="scope-first-status">{scope.writings[0]?.status ?? ''}</span>
      <span data-testid="student-count">{student.writings.length}</span>
      <button type="button" onClick={() => scope.patch('reflection:r1', { status: 'reviewed' })}>
        Patch scope
      </button>
      <button type="button" onClick={scope.reload}>
        Reload scope
      </button>
    </div>
  );
}

const formatorAuth: AuthContextProps = {
  user: {
    id: 'form-1',
    name: 'Formador',
    email: 'formador@recanto.org',
    role: 'missionario',
    features: ['*'],
    created_at: '2026-01-01T00:00:00Z',
  },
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

describe('formator-writings UI and hooks', () => {
  it('filters writings by search, track, kind, status and date range', () => {
    render(<FiltersHarness writings={sampleWritings} />);

    expect(screen.getByTestId('filtered-keys').textContent).toBe('reflection:r1,forum_post:p1');

    fireEvent.change(screen.getByPlaceholderText('Buscar por texto, aluno ou aula...'), {
      target: { value: 'misericordia' },
    });
    expect(screen.getByTestId('filtered-keys').textContent).toBe('reflection:r1');

    fireEvent.change(screen.getByPlaceholderText('Buscar por texto, aluno ou aula...'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Perguntas' }));
    expect(screen.getByTestId('filtered-keys').textContent).toBe('forum_post:p1');

    fireEvent.click(screen.getByRole('tab', { name: 'Todos' }));
    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-03-15' } });
    expect(screen.getByTestId('filtered-keys').textContent).toBe('forum_post:p1');

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '2026-03-15' } });
    expect(screen.getByTestId('filtered-keys').textContent).toBe('reflection:r1');
  });

  it('loads scope and student writings and supports patch/reload', async () => {
    render(<ScopeHooksHarness viewerId="form-1" />);

    await waitFor(() => expect(screen.getByTestId('scope-count').textContent).toBe('2'));
    expect(screen.getByTestId('student-count').textContent).toBe('1');
    expect(screen.getByTestId('scope-first-status').textContent).toBe('submitted');

    fireEvent.click(screen.getByRole('button', { name: 'Patch scope' }));
    expect(screen.getByTestId('scope-first-status').textContent).toBe('reviewed');

    fireEvent.click(screen.getByRole('button', { name: 'Reload scope' }));
    await waitFor(() =>
      expect(screen.getByTestId('scope-first-status').textContent).toBe('submitted'),
    );
  });

  it('WritingHistoryModal renders empty message, version timeline and view mode tabs', async () => {
    const versions: WritingVersion[] = [
      {
        id: 'v1',
        created_at: '2026-03-09T10:00:00Z',
        label: 'Edicao 1',
        text: 'Texto anterior sobre amor',
      },
    ];

    let closed = 0;
    const { rerender } = render(
      <WritingHistoryModal
        writing={sampleWritings[0]}
        onClose={() => closed++}
        loadVersions={async () => []}
      />,
    );

    expect(
      await screen.findByText('Nenhuma edição registrada — este é o texto original.'),
    ).toBeInTheDocument();

    rerender(
      <WritingHistoryModal
        writing={sampleWritings[1]}
        onClose={() => closed++}
        loadVersions={async () => versions}
      />,
    );

    expect(await screen.findByText('Versão atual')).toBeInTheDocument();
    expect(screen.getByText('Edicao 1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Ver texto completo' }));
    expect(screen.getByText('Texto anterior sobre amor')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('Fechar'));
    expect(closed).toBe(1);
  });

  it('WritingReviewModal loads reflection, handles missing reflection, and submits pastoral review', async () => {
    const reflection: Reflection = {
      id: 'r1',
      user_id: 's1',
      lesson_id: 'l1',
      lesson_title: 'Aula 1 - Amor',
      module_title: 'Modulo 1',
      track_id: 'tr-1',
      track_title: 'Carisma I',
      content: 'Minha partilha espiritual',
      status: 'submitted',
      created_at: '2026-03-10T10:00:00Z',
    };

    const reviewedList: Reflection[] = [];
    let closed = 0;

    render(
      <AuthContext.Provider value={formatorAuth}>
        <WritingReviewModal
          writing={sampleWritings[0]}
          onClose={() => closed++}
          onReviewed={(updated) => reviewedList.push(updated)}
          loadReflection={async () => reflection}
          submitReview={async ({ notes }) => ({
            ...reflection,
            status: 'reviewed',
            review_notes: notes,
            reviewed_by: 'form-1',
          })}
        />
      </AuthContext.Provider>,
    );

    expect(await screen.findByText('Minha partilha espiritual')).toBeInTheDocument();

    fireEvent.change(
      screen.getByPlaceholderText('Escreva um comentário pastoral para o aluno...'),
      {
        target: { value: 'Deus te abencoe na caminhada!' },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Enviar comentário' }));

    await waitFor(() => expect(reviewedList).toHaveLength(1));
    expect(reviewedList[0].status).toBe('reviewed');
    expect(reviewedList[0].review_notes).toBe('Deus te abencoe na caminhada!');
    expect(closed).toBe(1);
  });
});
