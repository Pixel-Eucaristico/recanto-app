import { cookies } from 'next/headers';
import { adminAuth } from './firebaseAdmin';
import { createSessionService, verifySessionWithDeps } from './sessionService.core';

export const sessionService = createSessionService(cookies);

/**
 * Verify session token and return user data with role from Firestore
 * Returns null if session is invalid or expired
 */
export async function verifySession() {
  return verifySessionWithDeps({
    getToken: () => sessionService.get(),
    verifyIdToken: (token) => adminAuth.verifyIdToken(token),
    getUserDoc: async (uid) => {
      const { firestore } = await import('./firebaseAdmin');
      return firestore.collection('users').doc(uid).get();
    },
  });
}
