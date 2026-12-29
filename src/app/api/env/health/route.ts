import { sessionService } from '@/domains/auth/services/sessionService';
import { adminAuth, firestore } from '@/domains/auth/services/firebaseAdmin';
import { handleEnvHealthGet } from './healthRoute.core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function isAdmin(): Promise<boolean> {
  const token = await sessionService.get();
  if (!token) return false;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const userDoc = await firestore.collection('users').doc(decoded.uid).get();
    const role = userDoc.exists ? (userDoc.data()?.role as string | undefined) : undefined;
    return role === 'admin';
  } catch {
    return false;
  }
}

export async function GET() {
  return handleEnvHealthGet({
    loadEnv: async () => (await import('@/config/env')).env as unknown as Record<string, unknown>,
    isAdmin,
  });
}
