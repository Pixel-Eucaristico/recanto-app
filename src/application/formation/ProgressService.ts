import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { trackRepository } from '@/infrastructure/formation/TrackRepository';
import { lessonRepository } from '@/infrastructure/formation/LessonRepository';
import { userService } from '@/services/firebase';
import { notificationService } from '@/application/notifications/NotificationService';
import { ProgressService, type ProgressNotificationDeps } from './ProgressService.core';

export { ProgressService, type ProgressNotificationDeps };

export const progressService = new ProgressService(progressRepository, {
  tracks: trackRepository,
  lessons: lessonRepository,
  getUser: (userId) => userService.get(userId),
  notifyMany: (userIds, payload) => notificationService.notifyMany(userIds, payload),
});
