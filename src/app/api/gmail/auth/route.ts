export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { verifySession } from '@/domains/auth/services/sessionService';
import { env } from '@/config/env';
import { resolveGoogleCallbackUri } from '@/integrations/google-calendar/GoogleCalendarService.core';
import { handleGmailAuthGet } from '../../google/googleOAuthRoutes.core';

export async function GET(req: NextRequest) {
  return handleGmailAuthGet(req.url, {
    verifySession,
    clientId: env.GOOGLE_CLIENT_ID,
    callbackUri: resolveGoogleCallbackUri(env),
  });
}
