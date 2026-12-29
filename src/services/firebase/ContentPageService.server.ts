import { firestore } from '@/domains/auth/services/firebaseAdmin';
import type { CMSPage } from '@/types/cms-types';
import { ContentPageServerServiceCore } from './ContentPageService.server.core';

const COLLECTION_NAME = 'content_pages';

class ContentPageServerService {
  private readonly core = new ContentPageServerServiceCore({
    queryBySlug: async (slug) => {
      const snapshot = await firestore
        .collection(COLLECTION_NAME)
        .where('slug', '==', slug)
        .limit(1)
        .get();
      if (snapshot.empty) return null;
      const docSnap = snapshot.docs[0];
      return { id: docSnap.id, ...docSnap.data() } as CMSPage;
    },
    queryPublished: async () => {
      const snapshot = await firestore
        .collection(COLLECTION_NAME)
        .where('is_published', '==', true)
        .orderBy('created_at', 'desc')
        .get();
      return snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }) as CMSPage);
    },
    getById: async (pageId) => {
      const docSnap = await firestore.collection(COLLECTION_NAME).doc(pageId).get();
      if (!docSnap.exists) return null;
      return { id: docSnap.id, ...docSnap.data() } as CMSPage;
    },
  });

  async getBySlug(slug: string): Promise<CMSPage | null> {
    return this.core.getBySlug(slug);
  }

  async listPublished(): Promise<CMSPage[]> {
    return this.core.listPublished();
  }

  async getById(pageId: string): Promise<CMSPage | null> {
    return this.core.getById(pageId);
  }
}

export const contentPageServerService = new ContentPageServerService();
