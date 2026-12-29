export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { adminAuth } from '@/domains/auth/services/firebaseAdmin';
import { sessionService } from '@/domains/auth/services/sessionService';
import { handleLoginPost } from '../authRoutes.core';

export async function POST(req: Request) {
  return handleLoginPost(req, {
    session: sessionService,
    verifyIdToken: (token, checkRevocation) => adminAuth.verifyIdToken(token, checkRevocation),
  });
}
