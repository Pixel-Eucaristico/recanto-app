/**
 * FormationAdminService — operações de criação/edição/remoção de tracks/módulos/aulas.
 * Cuida dos relacionamentos: ao criar módulo adiciona ao track.module_ids, etc.
 */

import { trackRepository } from '@/infrastructure/formation/TrackRepository';
import { moduleRepository } from '@/infrastructure/formation/ModuleRepository';
import { lessonRepository } from '@/infrastructure/formation/LessonRepository';
import { trackTypeRepository } from '@/infrastructure/formation/TrackTypeRepository';
import {
  FormationAdminService,
  type FormationAdminServiceDeps,
  type SaveTrackInput,
} from './FormationAdminService.core';

export { FormationAdminService, type FormationAdminServiceDeps, type SaveTrackInput };

export const formationAdminService = new FormationAdminService({
  tracks: trackRepository,
  modules: moduleRepository,
  lessons: lessonRepository,
  trackTypes: trackTypeRepository,
});
