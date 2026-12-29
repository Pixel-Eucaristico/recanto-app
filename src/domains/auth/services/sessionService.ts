import { cookies } from 'next/headers';
import {
  createSessionService,
  verifySessionWithDeps,
  type SessionVerifierDeps,
} from './sessionService.core';

export const sessionService = createSessionService(cookies);

/**
 * Verify session token and return user data with role from Firestore
 * Returns null if session is invalid or expired
 */
export async function verifySession(deps?: SessionVerifierDeps) {
  return verifySessionWithDeps(
    deps ?? {
      getToken: () => sessionService.get(),
      verifyIdToken: async (token) => {
        const { adminAuth } = await import('./firebaseAdmin');
        return adminAuth.verifyIdToken(token);
      },
      getUserDoc: async (uid) => {
        const { firestore } = await import('./firebaseAdmin');
        return firestore.collection('users').doc(uid).get();
      },
    },
  );
}
