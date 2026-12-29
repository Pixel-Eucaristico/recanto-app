export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleCalendarDisconnectPost } from '../calendarRoutes.core';

export async function POST() {
  return handleCalendarDisconnectPost({
    verifySession,
    service: googleCalendarService,
  });
}
