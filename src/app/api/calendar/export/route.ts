export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { verifySession } from '@/domains/auth/services/sessionService';
import type { Event } from '@/types/firebase-entities';
import { handleCalendarExportPost } from '../calendarRoutes.core';

export async function POST() {
  return handleCalendarExportPost({
    verifySession,
    getConfig: (uid) => googleCalendarService.getConfig(uid),
    listFutureEvents: async (sinceIso, limitCount) => {
      const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
      const snapshot = await firestore
        .collection('events')
        .where('start', '>=', sinceIso)
        .limit(limitCount)
        .get();
      return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Event);
    },
    createEventInGoogle: (event, config) =>
      googleCalendarService.createEventInGoogle(event, config),
    updateEventInGoogle: (event, config) =>
      googleCalendarService.updateEventInGoogle(event, config),
    updateEventSyncFields: async (eventId, fields) => {
      const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
      await firestore.collection('events').doc(eventId).update(fields);
    },
  });
}
