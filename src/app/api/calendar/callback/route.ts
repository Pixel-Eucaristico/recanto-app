export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { handleCalendarCallbackGet } from '../calendarRoutes.core';

export async function GET(req: NextRequest) {
  return handleCalendarCallbackGet(req.url, {
    getUser: async (userId) => {
      const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
      const userDoc = await firestore.collection('users').doc(userId).get();
      return { exists: userDoc.exists, email: userDoc.data()?.email as string | undefined };
    },
    getTokensFromCode: (code) => googleCalendarService.getTokensFromCode(code),
    saveConfig: (userId, config) => googleCalendarService.saveConfig(userId, config),
  });
}
