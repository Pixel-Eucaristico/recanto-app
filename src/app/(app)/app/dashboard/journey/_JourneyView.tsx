'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { studentWritingsService } from '@/application/formation/StudentWritingsService';
import { useAccess } from '@/shared/hooks/useAccess';
import { LoadingCard } from '@/shared/components/LoadingCard';
import { EmptyState } from '@/shared/components/EmptyState';
import {
  JourneyHero,
  ContinueCard,
  TracksInProgress,
  BookShelf,
  RecentAnnotations,
  CreatorView,
  QuickAccess,
  ForumActivity,
  ActivityHistory,
  useJourneyData,
} from '@/features/journey';

export interface JourneyViewDeps {
  useJourneyHook?: typeof useJourneyData;
  countPendingReviewsFn?: typeof studentWritingsService.countPendingReviews;
  renderForumActivity?: (userId: string) => React.ReactNode;
  renderRecentAnnotations?: (userId: string) => React.ReactNode;
}

const defaultCountPendingReviews: typeof studentWritingsService.countPendingReviews = (
  viewerId,
  isAdmin,
) => studentWritingsService.countPendingReviews(viewerId, isAdmin);

export function JourneyView({ deps = {} }: { deps?: JourneyViewDeps }) {
  const useJourney = deps.useJourneyHook ?? useJourneyData;
  const countPendingReviewsFn = deps.countPendingReviewsFn ?? defaultCountPendingReviews;

  const { user, isAdmin, isFormatorLike, can } = useAccess();
  const journey = useJourney(user?.id);
  const [pendingReviews, setPendingReviews] = useState(0);

  const viewerId = user?.id;
  useEffect(() => {
    if (!viewerId || !isFormatorLike) {
      setPendingReviews(0);
      return;
    }
    let cancelled = false;
    countPendingReviewsFn(viewerId, isAdmin)
      .then((n) => {
        if (!cancelled) setPendingReviews(n);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [viewerId, isFormatorLike, isAdmin, countPendingReviewsFn]);

  if (!user) return <div className="p-6">Faça login pra ver sua jornada.</div>;

  const isCreator = isFormatorLike;
  const canHabits = can('log:habits');
  const canNotebook = can('complete:formation');
  const canChallenges = can('manage:challenges') || isAdmin || user.role === 'recantiano';

  return (
    <div className="min-h-screen bg-base-200 p-3 sm:p-6">
      <div className="max-w-3xl lg:max-w-5xl mx-auto space-y-3 sm:space-y-4">
        {journey.error && (
          <div className="alert alert-error text-sm">
            <span>{journey.error}</span>
          </div>
        )}

        <JourneyHero
          userName={user.name ?? user.id}
          streakDays={journey.streakDays}
          lessonsCompleted={journey.totalLessonsCompleted}
          booksRead={journey.totalBooksRead}
        />

        {journey.loading ? (
          <LoadingCard label="Carregando sua jornada..." />
        ) : (
          <>
            {journey.lastActivity && <ContinueCard lastActivity={journey.lastActivity} />}

            {!journey.lastActivity && (
              <EmptyState
                icon={<Sparkles className="w-10 h-10" />}
                title="Sua jornada está esperando"
                description="Comece uma trilha de formação ou abra um livro pra ver seu progresso aqui."
              />
            )}

            <QuickAccess
              canHabits={canHabits}
              canNotebook={canNotebook}
              canChallenges={canChallenges}
            />

            {isCreator && <CreatorView pendingReviews={pendingReviews} />}

            <TracksInProgress tracks={journey.tracksInProgress} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 items-start">
              <div className="space-y-3 sm:space-y-4">
                <BookShelf books={journey.books} />
                <ActivityHistory data={journey} />
              </div>

              <div className="space-y-3 sm:space-y-4">
                {deps.renderForumActivity ? (
                  deps.renderForumActivity(user.id)
                ) : (
                  <ForumActivity userId={user.id} />
                )}
                {deps.renderRecentAnnotations ? (
                  deps.renderRecentAnnotations(user.id)
                ) : (
                  <RecentAnnotations userId={user.id} />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
