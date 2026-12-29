export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { googleYouTubeService } from '@/integrations/google-youtube/GoogleYouTubeService';
import { verifySession } from '@/domains/auth/services/sessionService';
import { handleYouTubeDisconnectPost } from '../youtubeRoutes.core';

export async function POST() {
  return handleYouTubeDisconnectPost({
    verifySession,
    deleteTokens: (uid) => googleYouTubeService.deleteTokens(uid),
  });
}
