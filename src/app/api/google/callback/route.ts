export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import { googleCalendarService } from '@/integrations/google-calendar/GoogleCalendarService';
import { env } from '@/config/env';
import { resolveGoogleCallbackUri } from '@/integrations/google-calendar/GoogleCalendarService.core';
import { handleGoogleCallbackGet } from '../googleOAuthRoutes.core';

export async function GET(req: NextRequest) {
  return handleGoogleCallbackGet(req.url, {
    getYouTubeTokensFromCode: (code) => googleYouTubeService.getTokensFromCode(code),
    saveYouTubeTokens: (uid, tokens) => googleYouTubeService.saveTokens(uid, tokens as never),
    getCalendarTokensFromCode: (code) => googleCalendarService.getTokensFromCode(code),
    saveCalendarConfig: (uid, config) => googleCalendarService.saveConfig(uid, config),
    saveGmailTokens: async (data) => {
      const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
      await firestore.collection('config').doc('gmail_oauth').set(data);
    },
    clientId: env.GOOGLE_CLIENT_ID,
    clientSecret: env.GOOGLE_CLIENT_SECRET,
    callbackUrl: resolveGoogleCallbackUri(env),
  });
}
