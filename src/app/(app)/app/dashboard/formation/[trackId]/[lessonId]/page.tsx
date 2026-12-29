'use client';

import { use } from 'react';
import { LessonView } from './_LessonView';

interface Props {
  params: Promise<{ trackId: string; lessonId: string }>;
}

export default function LessonPage({ params }: Props) {
  const { trackId, lessonId } = use(params);
  return <LessonView trackId={trackId} lessonId={lessonId} />;
}
