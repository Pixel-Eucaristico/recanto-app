export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { sessionService } from '@/domains/auth/services/sessionService';
import { handleLogoutPost } from '../authRoutes.core';

export async function POST() {
  return handleLogoutPost({ session: sessionService });
}
