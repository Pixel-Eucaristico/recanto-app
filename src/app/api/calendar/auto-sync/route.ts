export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { calendarAutoSync } from '@/services/calendar-auto-sync';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleCalendarAutoSyncPost } from '../calendarRoutes.core';

export async function POST(req: NextRequest) {
  return handleCalendarAutoSyncPost(req, {
    verifySession,
    startAutoSync: () => calendarAutoSync.startAutoSync(),
    stopAutoSync: () => calendarAutoSync.stopAutoSync(),
  });
}
