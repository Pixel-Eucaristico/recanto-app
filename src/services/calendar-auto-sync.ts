/**
 * Serviço de Sincronização Automática com Google Calendar
 * Monitora mudanças em eventos e sincroniza automaticamente
 *
 * IMPORTANTE: Este serviço é SERVER-SIDE ONLY
 */

import type { Event } from '@/types/firebase-entities';
import type { GoogleCalendarConfig } from '@/types/google-calendar';
import { CalendarAutoSyncCore, type CalendarAutoSyncAdapter } from './calendar-auto-sync.core';

export interface CalendarFirebaseDeps {
  firestore?: {
    collection: (name: string) => {
      where: (
        field: string,
        op: string,
        val: unknown,
      ) => {
        limit: (n: number) => {
          get: () => Promise<{ docs: Array<{ id: string; data: () => Record<string, unknown> }> }>;
        };
        get: () => Promise<{ docs: Array<{ id: string; data: () => Record<string, unknown> }> }>;
      };
      doc: (id: string) => {
        get: () => Promise<{
          exists: boolean;
          id: string;
          data: () => Record<string, unknown> | undefined;
        }>;
        update: (data: Record<string, unknown>) => Promise<void>;
      };
    };
  };
  googleCalendarService?: {
    syncFromGoogleCalendar: (userId: string) => Promise<{ eventsAdded?: number }>;
    createEventInGoogle: (
      event: Event,
      config: GoogleCalendarConfig & { role?: string | null },
    ) => Promise<string>;
    updateEventInGoogle: (
      event: Event,
      config: GoogleCalendarConfig & { role?: string | null },
    ) => Promise<void>;
  };
}

async function loadFirebaseCalendarAdapter(
  deps?: CalendarFirebaseDeps,
): Promise<CalendarAutoSyncAdapter> {
  const firestore =
    deps?.firestore ??
    ((await import('@/domains/auth/services/firebaseAdmin')).firestore as unknown as NonNullable<
      CalendarFirebaseDeps['firestore']
    >);
  const googleCalendarService =
    deps?.googleCalendarService ??
    (await import('@/integrations/google-calendar/GoogleCalendarService')).googleCalendarService;

  return {
    getEnabledConfigs: async () => {
      const snapshot = await firestore
        .collection('google_calendar_configs')
        .where('syncEnabled', '==', true)
        .get();
      return snapshot.docs.map((item) => ({
        userId: item.id,
        config: item.data() as unknown as GoogleCalendarConfig,
      }));
    },
    getUserRole: async (userId) => {
      const userDoc = await firestore.collection('users').doc(userId).get();
      return (userDoc.data()?.role as string | null) || null;
    },
    syncFromGoogleCalendar: (userId) => googleCalendarService.syncFromGoogleCalendar(userId),
    getFutureEvents: async (sinceIso, limitCount) => {
      const snapshot = await firestore
        .collection('events')
        .where('start', '>=', sinceIso)
        .limit(limitCount)
        .get();
      return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Event);
    },
    getEventById: async (eventId) => {
      const eventDoc = await firestore.collection('events').doc(eventId).get();
      if (!eventDoc.exists) {
        return null;
      }
      return { id: eventDoc.id, ...eventDoc.data() } as Event;
    },
    createEventInGoogle: (event, config) =>
      googleCalendarService.createEventInGoogle(event, config),
    updateEventInGoogle: (event, config) =>
      googleCalendarService.updateEventInGoogle(event, config),
    updateEventSyncFields: async (eventId, fields) => {
      await firestore.collection('events').doc(eventId).update(fields);
    },
  };
}

export class CalendarAutoSyncService {
  private readonly core: CalendarAutoSyncCore;

  constructor(
    loadAdapter: () => Promise<CalendarAutoSyncAdapter> = loadFirebaseCalendarAdapter,
    getIntervalMs?: () => number,
    now?: () => Date,
  ) {
    this.core = new CalendarAutoSyncCore(loadAdapter, getIntervalMs, now);
  }

  startAutoSync() {
    this.core.startAutoSync();
  }

  stopAutoSync() {
    this.core.stopAutoSync();
  }

  async syncEvent(eventId: string) {
    await this.core.syncEvent(eventId);
  }
}

export { loadFirebaseCalendarAdapter };

export const calendarAutoSync = new CalendarAutoSyncService();
