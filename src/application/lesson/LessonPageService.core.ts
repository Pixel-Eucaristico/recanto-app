import type {
  FormationTrack,
  FormationModule,
  FormationLesson,
  LessonProgress,
  LessonWithProgress,
  TrackWithProgress,
  UnlockResult,
} from '@/domain/formation/types';

export interface LessonPageData {
  track: FormationTrack;
  module: FormationModule;
  lesson: FormationLesson;
  progress: LessonProgress | null;
  unlockResult: UnlockResult;
  siblings: LessonWithProgress[];
  index: number;
  prev?: LessonWithProgress;
  next?: LessonWithProgress;
}

export interface LessonPageServiceDeps {
  getTrackWithProgress: (
    trackId: string,
    userId: string,
    habitsBlocked: boolean,
  ) => Promise<TrackWithProgress>;
}

export class LessonPageService {
  constructor(private readonly deps: LessonPageServiceDeps) {}

  async getLessonPage(
    trackId: string,
    lessonId: string,
    userId: string,
    habitsBlocked: boolean,
  ): Promise<LessonPageData> {
    const trackWithProgress = await this.deps.getTrackWithProgress(trackId, userId, habitsBlocked);
    const track = trackWithProgress.track;

    const moduleWithProgress = trackWithProgress.modules.find((m) =>
      m.lessons.some((l) => l.lesson.id === lessonId),
    );
    if (!moduleWithProgress) throw new Error('Aula não encontrada nesta trilha.');
    const foundModule = moduleWithProgress.module;

    const siblings = moduleWithProgress.lessons;
    const index = siblings.findIndex((l) => l.lesson.id === lessonId);
    const current = siblings[index];
    if (!current) throw new Error('Aula não encontrada.');

    return {
      track,
      module: foundModule,
      lesson: current.lesson,
      progress: current.progress,
      unlockResult: current.unlockResult,
      siblings,
      index,
      prev: index > 0 ? siblings[index - 1] : undefined,
      next: index < siblings.length - 1 ? siblings[index + 1] : undefined,
    };
  }
}
