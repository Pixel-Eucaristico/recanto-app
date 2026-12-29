'use client';

import HeroCommunityFeedback from './components/HeroCommunityFeedback';
import HeroMissionOverview from './components/HeroMissionOverview';
import PublicEvents from '@/components/blocks/public-events';

import type { Event } from '@/types/firebase-entities';

export const MainPage = ({ loadEvents }: { loadEvents?: () => Promise<Event[]> } = {}) => {
  return (
    <div>
      <HeroMissionOverview />
      <PublicEvents loadEvents={loadEvents} />
      <HeroCommunityFeedback />
    </div>
  );
};
