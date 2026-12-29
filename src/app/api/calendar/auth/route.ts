export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleCalendarAuthGet } from '../calendarRoutes.core';

export async function GET(req: NextRequest) {
  return handleCalendarAuthGet(req.url, {
    verifySession,
    getAuthUrl: (uid, returnTo) => googleCalendarService.getAuthUrl(uid, returnTo),
  });
}
