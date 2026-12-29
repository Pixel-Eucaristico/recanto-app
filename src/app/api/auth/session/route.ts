export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { sessionService } from '@/domains/auth/services/sessionService';
import { adminAuth } from '@/domains/auth/services/firebaseAdmin';
import { handleSessionGet } from '../authRoutes.core';

export async function GET() {
  return handleSessionGet({
    session: sessionService,
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
  });
}
