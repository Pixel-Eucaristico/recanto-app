export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleYouTubeMetadataGet } from '../youtubeRoutes.core';

export async function GET(req: NextRequest) {
  return handleYouTubeMetadataGet(req.url, {
    verifySession,
    getVideoMetadata: (uid, id) => googleYouTubeService.getVideoMetadata(uid, id),
  });
}
