export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleYouTubeAuthGet } from '../youtubeRoutes.core';

export async function GET(req: NextRequest) {
  return handleYouTubeAuthGet(req.url, {
    verifySession,
    getAuthUrl: (uid, returnTo) => googleYouTubeService.getAuthUrl(uid, returnTo),
  });
}
