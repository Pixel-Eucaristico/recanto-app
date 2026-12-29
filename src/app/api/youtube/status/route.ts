export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { googleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleYouTubeStatusGet } from '../youtubeRoutes.core';

export async function GET() {
  return handleYouTubeStatusGet({
    verifySession,
    getTokens: (uid) => googleYouTubeService.getTokens(uid),
  });
}
