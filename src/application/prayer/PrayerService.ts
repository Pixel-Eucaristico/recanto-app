import {
  prayerIntentionRepository,
  prayerLogRepository,
} from '@/infrastructure/prayer/PrayerRepository';
import { userService } from '@/services/firebase';
import { notificationService } from '@/application/notifications/NotificationService';
import {
  PrayerService,
  type CreateIntentionInput,
  type PrayerServiceDeps,
} from './PrayerService.core';

export { PrayerService, type CreateIntentionInput, type PrayerServiceDeps };

export const prayerService = new PrayerService({
  intentions: prayerIntentionRepository,
  logs: prayerLogRepository,
  getUser: (userId) => userService.get(userId),
  notify: (input) => notificationService.notify(input),
});
