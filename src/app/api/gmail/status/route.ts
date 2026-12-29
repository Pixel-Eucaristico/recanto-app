import { handleGmailStatusDelete, handleGmailStatusGet } from '../../google/googleOAuthRoutes.core';

const gmailStore = {
  get: async () => {
    const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
    const snap = await firestore.collection('config').doc('gmail_oauth').get();
    if (!snap.exists) return null;
    return snap.data() as { access_token?: string; refresh_token?: string; expires_at: string };
  },
  set: async (data: {
    access_token: string;
    refresh_token?: string;
    expires_at: string;
    updated_at: string;
  }) => {
    const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
    await firestore.collection('config').doc('gmail_oauth').set(data);
  },
  delete: async () => {
    const { firestore } = await import('@/domains/auth/services/firebaseAdmin');
    await firestore.collection('config').doc('gmail_oauth').delete();
  },
};

export async function GET() {
  return handleGmailStatusGet({
    store: gmailStore,
    clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  });
}

export async function DELETE() {
  return handleGmailStatusDelete(gmailStore);
}
