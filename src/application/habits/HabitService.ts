import { habitRepository } from '@/infrastructure/habits/HabitRepository';
import { habitLogRepository } from '@/infrastructure/habits/HabitLogRepository';
import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { HabitService, type HabitServiceDeps, type SaveHabitInput } from './HabitService.core';

export { HabitService, type HabitServiceDeps, type SaveHabitInput };

export const habitService = new HabitService({
  habits: habitRepository,
  logs: habitLogRepository,
  progress: progressRepository,
});
