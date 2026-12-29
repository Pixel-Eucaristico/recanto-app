export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleCalendarStatusGet } from '../calendarRoutes.core';

export async function GET() {
  return handleCalendarStatusGet({
    verifySession,
    getConfig: (uid) => googleCalendarService.getConfig(uid),
  });
}
