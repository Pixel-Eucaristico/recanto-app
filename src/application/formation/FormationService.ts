import { FormationService } from '@/application/formation/FormationService.core';
import { trackRepository } from '@/infrastructure/formation/TrackRepository';
import { moduleRepository } from '@/infrastructure/formation/ModuleRepository';
import { lessonRepository } from '@/infrastructure/formation/LessonRepository';
import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { habitService } from '@/application/habits/HabitService';

export { FormationService };

export const formationService = new FormationService(
  trackRepository,
  moduleRepository,
  lessonRepository,
  progressRepository,
  habitService,
);
