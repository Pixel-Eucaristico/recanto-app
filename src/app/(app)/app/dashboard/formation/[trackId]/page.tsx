'use client';

import { use } from 'react';
import { TrackPageView } from './_TrackPageView';

interface Props {
  params: Promise<{ trackId: string }>;
}

export default function TrackPage({ params }: Props) {
  const { trackId } = use(params);
  return <TrackPageView trackId={trackId} />;
}
