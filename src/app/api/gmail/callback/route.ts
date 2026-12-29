import { NextRequest } from 'next/server';
import { cleanEnvVar } from '@/integrations/google-calendar/GoogleCalendarService.core';
import { handleGmailCallbackGet } from '../../google/googleOAuthRoutes.core';

export async function GET(request: NextRequest) {
  return handleGmailCallbackGet(request.url, {
    appUrl: cleanEnvVar(process.env.NEXT_PUBLIC_APP_URL),
    clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    saveTokens: async (data) => {
      const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
      await firestore.collection('config').doc('gmail_oauth').set(data);
    },
  });
}
