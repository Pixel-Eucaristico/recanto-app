export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { firestore } from '@/domains/auth/services/firebaseAdmin';
import { handleCalendarWebhookPost } from '../calendarRoutes.core';

export async function POST(req: NextRequest) {
  return handleCalendarWebhookPost(req, {
    findUserIdByChannel: async (channelId, resourceId) => {
      const snap = await firestore
        .collection('google_calendar_configs')
        .where('webhookChannelId', '==', channelId)
        .where('webhookResourceId', '==', resourceId)
        .limit(1)
        .get();
      if (snap.empty) return null;
      return snap.docs[0].data().userId as string;
    },
    syncFromGoogleCalendar: (uid) => googleCalendarService.syncFromGoogleCalendar(uid),
  });
}
