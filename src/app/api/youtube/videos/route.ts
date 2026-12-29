export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleYouTubeVideosGet } from '../youtubeRoutes.core';

export async function GET(req: NextRequest) {
  return handleYouTubeVideosGet(req.url, {
    verifySession,
    listMyVideos: (uid, opts) => googleYouTubeService.listMyVideos(uid, opts),
  });
}
