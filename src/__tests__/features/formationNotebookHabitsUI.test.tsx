import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { TracksList } from '@/features/formation/components/TracksList';
import { ModuleAccordion } from '@/features/formation/components/ModuleAccordion';
import { StreakBadge } from '@/features/habits/components/StreakBadge';
import { ReflectionEditor } from '@/features/spiritual-notebook/components/ReflectionEditor';
import { NotebookHistory } from '@/features/spiritual-notebook/components/NotebookHistory';
import { CreatorView } from '@/features/journey/components/CreatorView/CreatorView';
import { ActivityHistory } from '@/features/journey/components/ActivityHistory/ActivityHistory';
import type { FormationTrack, ModuleWithProgress } from '@/domain/formation/types';
import type { Reflection } from '@/domain/spiritual-notebook/types';
import type { JourneyData } from '@/features/journey/hooks/useJourneyData';

describe('Formation, Spiritual Notebook, Habits & Journey UI Components', () => {
  it('TracksList e ModuleAccordion renderizam estados loading, vazio e lista interativa', () => {
    const track: FormationTrack = {
      id: 't1',
      title: 'Caminho Interior',
      description: 'Formação sobre oração.',
      type: 'retreat',
      required_roles: [],
      module_ids: ['m1'],
      age_rating: 'L',
      is_published: true,
      order: 0,
      created_at: '',
    };
    const mod: ModuleWithProgress = {
      module: {
        id: 'm1',
        track_id: 't1',
        title: 'Módulo Inicial',
        description: '',
        lesson_ids: ['l1'],
        order: 0,
        created_at: '',
      },
      lessons: [
        {
          lesson: {
            id: 'l1',
            module_id: 'm1',
            title: 'Primeira Meditação',
            description: '',
            order: 0,
            video_url: '',
            video_duration_seconds: 120,
            min_watch_percent: 80,
            unlock_after_hours: 0,
            requires_reflection: false,
            requires_quiz: false,
            requires_forum_post: false,
            material_ids: [],
            highlight_quotes: [],
            components: [],
            created_at: '',
          },
          progress: null,
          unlockResult: { isUnlocked: true, blockedBy: [] },
        },
      ],
      completedCount: 0,
    };

    const { rerender } = render(
      <TracksList tracks={[]} progressMap={new Map()} userRole="missionario" loading />,
    );
    expect(document.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);

    rerender(<TracksList tracks={[]} progressMap={new Map()} userRole="missionario" />);
    expect(screen.getByText(/Nenhuma trilha disponível/i)).toBeInTheDocument();

    rerender(
      <div>
        <TracksList
          tracks={[track]}
          progressMap={new Map([['t1', { completed: 1, total: 2 }]])}
          userRole="missionario"
        />
        <ModuleAccordion moduleWithProgress={mod} trackId="t1" />
      </div>,
    );
    expect(screen.getByText('Caminho Interior')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Módulo Inicial'));
    expect(screen.getByText('Primeira Meditação')).toBeInTheDocument();
  });

  it('StreakBadge, ReflectionEditor, NotebookHistory, CreatorView e ActivityHistory renderizam', () => {
    const refl: Reflection = {
      id: 'r1',
      user_id: 'u1',
      lesson_id: 'l1',
      lesson_title: 'Aula 1',
      module_title: 'M1',
      track_id: 't1',
      track_title: 'T1',
      content: 'Conteúdo completo com mais de vinte caracteres para aprovação.',
      status: 'submitted',
      submitted_at: '2025-02-01T10:00:00Z',
      created_at: '',
      updated_at: '',
    };
    const journeyData: JourneyData = {
      loading: false,
      error: null,
      streakDays: 3,
      lastActivity: null,
      tracksInProgress: [
        {
          track: {
            id: 't1',
            title: 'Trilha Fiel',
            description: '',
            type: 'formation',
            required_roles: [],
            module_ids: [],
            age_rating: 'L',
            is_published: true,
            order: 0,
            created_at: '',
          },
          progress: { completed: 2, total: 4, percent: 50 },
          lastUpdated: '2025-02-01T10:00:00Z',
        },
      ],
      books: [
        {
          id: 'bp1',
          user_id: 'u1',
          book_id: 'b1',
          book_title: 'Imitação de Cristo',
          last_chapter_order: 2,
          percent: 100,
          completed_at: '2025-02-02T10:00:00Z',
          updated_at: '2025-02-02T10:00:00Z',
        },
      ],
      totalLessonsCompleted: 2,
      totalBooksRead: 1,
    };

    render(
      <div>
        <StreakBadge current={5} size="md" />
        <ReflectionEditor
          reflection={refl}
          saving={false}
          error={null}
          onSaveDraft={async () => {}}
          onSubmit={async () => {}}
          onAddNote={async () => {}}
        />
        <NotebookHistory reflections={[refl]} />
        <NotebookHistory reflections={[]} />
        <CreatorView pendingReviews={4} />
        <ActivityHistory data={journeyData} />
      </div>,
    );

    expect(screen.getByText('5 dias')).toBeInTheDocument();
    expect(screen.getByText(/Ainda não há reflexões registradas/i)).toBeInTheDocument();
    expect(screen.getByText('Meus alunos')).toBeInTheDocument();
    expect(screen.getByText(/Concluiu "Imitação de Cristo"/i)).toBeInTheDocument();
  });
});
