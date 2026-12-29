export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleCalendarListGet, handleCalendarListPost } from '../calendarRoutes.core';

export async function GET() {
  return handleCalendarListGet({
    verifySession,
    service: googleCalendarService,
  });
}

export async function POST(req: NextRequest) {
  return handleCalendarListPost(req, {
    verifySession,
    service: googleCalendarService,
  });
}
