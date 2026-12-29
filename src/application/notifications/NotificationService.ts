import { notificationRepository } from '@/infrastructure/notifications/NotificationRepository';
import {
  NotificationService,
  type NotificationRepo,
  type NotifyInput,
} from './NotificationService.core';

export { NotificationService, type NotificationRepo, type NotifyInput };

export const notificationService = new NotificationService(notificationRepository);
