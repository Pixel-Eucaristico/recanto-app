import { firestore as adminDb } from '@/domains/auth/services/firebaseAdmin';
import { handleSettingsGet, handleSettingsPost } from '../adminRoutes.core';

export async function POST(request: Request) {
  return handleSettingsPost(request, {
    saveSettingsDoc: async (data) => {
      await adminDb.collection('settings').doc('global').set(data, { merge: true });
    },
  });
}

export async function GET() {
  return handleSettingsGet({
    getSettingsDoc: async () => {
      const snap = await adminDb.collection('settings').doc('global').get();
      return { exists: snap.exists, data: () => snap.data() };
    },
  });
}
