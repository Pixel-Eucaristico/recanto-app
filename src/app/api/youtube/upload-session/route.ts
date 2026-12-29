export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { googleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleYouTubeUploadSessionPost } from '../youtubeRoutes.core';

export async function POST(req: NextRequest) {
  return handleYouTubeUploadSessionPost(req, {
    verifySession,
    createResumableSession: (uid, input) => googleYouTubeService.createResumableSession(uid, input),
  });
}
