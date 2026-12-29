import { FormSubmission, AdminEmailConfig } from '@/types/form-submissions';
import { firestore } from '@/domains/auth/services/firebaseAdmin';
import {
  AdminEmailConfigServiceCore,
  FormSubmissionServiceCore,
} from './FormSubmissionService.core';

const COLLECTION_NAME = 'form_submissions';
const CONFIG_PATH = 'config/admin_email';

class FormSubmissionService {
  private readonly core = new FormSubmissionServiceCore({
    create: async (data) => {
      const docRef = firestore.collection(COLLECTION_NAME).doc();
      const dataWithId = { ...data, id: docRef.id } as FormSubmission;
      await docRef.set(dataWithId);
      return dataWithId;
    },
    queryByField: async (field, value) => {
      const snapshot = await firestore.collection(COLLECTION_NAME).where(field, '==', value).get();
      return snapshot.docs.map((doc) => doc.data() as FormSubmission);
    },
    update: async (id, data) => {
      await firestore.collection(COLLECTION_NAME).doc(id).update(data);
    },
    queryRecent: async (sinceIso, limit) => {
      const snapshot = await firestore
        .collection(COLLECTION_NAME)
        .where('submitted_at', '>=', sinceIso)
        .orderBy('submitted_at', 'desc')
        .limit(limit)
        .get();
      return snapshot.docs.map((doc) => doc.data() as FormSubmission);
    },
  });

  async create(data: Omit<FormSubmission, 'id'>): Promise<FormSubmission> {
    return this.core.create(data);
  }

  async getByType(type: 'contact' | 'story'): Promise<FormSubmission[]> {
    return this.core.getByType(type);
  }

  async getByStatus(status: FormSubmission['status']): Promise<FormSubmission[]> {
    return this.core.getByStatus(status);
  }

  async getNewSubmissions(): Promise<FormSubmission[]> {
    return this.core.getNewSubmissions();
  }

  async markAsRead(submissionId: string): Promise<void> {
    await this.core.markAsRead(submissionId);
  }

  async markAsReplied(submissionId: string, repliedBy: string): Promise<void> {
    await this.core.markAsReplied(submissionId, repliedBy);
  }

  async addNotes(submissionId: string, notes: string): Promise<void> {
    await this.core.addNotes(submissionId, notes);
  }

  async archive(submissionId: string): Promise<void> {
    await this.core.archive(submissionId);
  }

  async getRecentSubmissions(limit: number = 50): Promise<FormSubmission[]> {
    return this.core.getRecentSubmissions(limit);
  }
}

class AdminEmailConfigService {
  private readonly core = new AdminEmailConfigServiceCore({
    get: async () => {
      const snapshot = await firestore.doc(CONFIG_PATH).get();
      if (!snapshot.exists) {
        return null;
      }
      return snapshot.data() as AdminEmailConfig;
    },
    set: async (data) => {
      await firestore.doc(CONFIG_PATH).set(data, { merge: true });
    },
  });

  async getConfig(): Promise<AdminEmailConfig | null> {
    return this.core.getConfig();
  }

  async updateConfig(config: Partial<AdminEmailConfig>, updatedBy: string): Promise<void> {
    await this.core.updateConfig(config, updatedBy);
  }
}

export const formSubmissionService = new FormSubmissionService();
export const adminEmailConfigService = new AdminEmailConfigService();
export default formSubmissionService;
