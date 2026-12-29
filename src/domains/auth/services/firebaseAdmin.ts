import type { App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { initFirebaseAdminApp, type FirebaseAdminInitDeps } from './firebaseAdmin.core';

export { initFirebaseAdminApp, type FirebaseAdminInitDeps };

const app: App = initFirebaseAdminApp();

export const adminAuth = getAuth(app);
export const firestore = getFirestore(app);
// Prevent "already initialized" error during HMR
try {
  firestore.settings({ ignoreUndefinedProperties: true });
} catch {
  // Ignore error if settings are already applied
}
