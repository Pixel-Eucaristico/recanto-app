/**
 * FormatorService — agrega dados pra a visão do formador.
 * Lista trilhas que o formador é responsável + alunos com progresso nelas.
 */

import { trackRepository } from '@/infrastructure/formation/TrackRepository';
import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { lessonRepository } from '@/infrastructure/formation/LessonRepository';
import { formationService } from '@/application/formation/FormationService';
import { trackEnrollmentRepository } from '@/infrastructure/enrollment/TrackEnrollmentRepository';
import { userService } from '@/services/firebase';
import {
  FormatorService,
  activityBand,
  ACTIVITY_BAND_LABELS,
  type ActivityBand,
  type FormatorScope,
  type FormatorServiceDeps,
  type FormatorStats,
  type StudentSummary,
} from './FormatorService.core';

export {
  FormatorService,
  activityBand,
  ACTIVITY_BAND_LABELS,
  type ActivityBand,
  type FormatorScope,
  type FormatorServiceDeps,
  type FormatorStats,
  type StudentSummary,
};

export const formatorService = new FormatorService({
  tracks: trackRepository,
  progress: progressRepository,
  lessons: lessonRepository,
  enrollments: trackEnrollmentRepository,
  getUser: (uid) => userService.get(uid),
  getTrackLessonCounts: (trackIds) => formationService.getTrackLessonCounts(trackIds),
});
