import { trackEnrollmentRepository } from '@/infrastructure/enrollment/TrackEnrollmentRepository';
import { trackRepository } from '@/infrastructure/formation/TrackRepository';
import { progressRepository } from '@/infrastructure/formation/ProgressRepository';
import { userService } from '@/services/firebase';
import { notificationService } from '@/application/notifications/NotificationService';
import {
  TrackEnrollmentService,
  type TrackEnrollmentServiceDeps,
} from './TrackEnrollmentService.core';

export { TrackEnrollmentService, type TrackEnrollmentServiceDeps };

export const trackEnrollmentService = new TrackEnrollmentService({
  enrollments: trackEnrollmentRepository,
  tracks: trackRepository,
  progress: progressRepository,
  getUser: (userId) => userService.get(userId),
  getUsersByRole: (role) => userService.getUsersByRole(role),
  notify: (input) => notificationService.notify(input),
  notifyMany: (userIds, payload) => notificationService.notifyMany(userIds, payload),
});
