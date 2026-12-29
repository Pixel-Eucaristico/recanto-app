export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleCalendarConfigurePost } from '../calendarRoutes.core';

export async function POST(req: NextRequest) {
  return handleCalendarConfigurePost(req, {
    verifySession,
    service: googleCalendarService,
  });
}
