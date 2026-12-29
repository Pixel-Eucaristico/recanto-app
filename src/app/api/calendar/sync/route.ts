export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleCalendarSyncPost } from '../calendarRoutes.core';

export async function POST() {
  return handleCalendarSyncPost({
    verifySession,
    syncFromGoogleCalendar: (uid) => googleCalendarService.syncFromGoogleCalendar(uid),
  });
}
