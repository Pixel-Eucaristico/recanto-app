import type { AdminEmailConfig, FormSubmission } from '@/types/form-submissions';

export interface FormSubmissionStore {
  create(data: Record<string, unknown>): Promise<FormSubmission>;
  queryByField(field: 'type' | 'status', value: string): Promise<FormSubmission[]>;
  update(id: string, data: Record<string, unknown>): Promise<void>;
  queryRecent(sinceIso: string, limit: number): Promise<FormSubmission[]>;
}

export interface AdminEmailConfigStore {
  get(): Promise<AdminEmailConfig | null>;
  set(data: Record<string, unknown>): Promise<void>;
}

export class FormSubmissionServiceCore {
  constructor(private readonly store: FormSubmissionStore) {}

  async create(data: Omit<FormSubmission, 'id'>): Promise<FormSubmission> {
    const cleanData = JSON.parse(JSON.stringify(data));
    return this.store.create({
      ...cleanData,
      created_at: new Date().toISOString(),
    });
  }

  async getByType(type: 'contact' | 'story'): Promise<FormSubmission[]> {
    return this.store.queryByField('type', type);
  }

  async getByStatus(status: FormSubmission['status']): Promise<FormSubmission[]> {
    return this.store.queryByField('status', status);
  }

  async getNewSubmissions(): Promise<FormSubmission[]> {
    return this.getByStatus('new');
  }

  async markAsRead(submissionId: string): Promise<void> {
    await this.update(submissionId, { status: 'read' });
  }

  async markAsReplied(submissionId: string, repliedBy: string): Promise<void> {
    await this.update(submissionId, {
      status: 'replied',
      replied_at: new Date().toISOString(),
      replied_by: repliedBy,
    });
  }

  async addNotes(submissionId: string, notes: string): Promise<void> {
    await this.update(submissionId, { admin_notes: notes });
  }

  async archive(submissionId: string): Promise<void> {
    await this.update(submissionId, { status: 'archived' });
  }

  private async update(id: string, data: Partial<FormSubmission>): Promise<void> {
    await this.store.update(id, {
      ...data,
      updated_at: new Date().toISOString(),
    });
  }

  async getRecentSubmissions(limit: number = 50): Promise<FormSubmission[]> {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return this.store.queryRecent(thirtyDaysAgo.toISOString(), limit);
  }
}

export class AdminEmailConfigServiceCore {
  constructor(private readonly store: AdminEmailConfigStore) {}

  async getConfig(): Promise<AdminEmailConfig | null> {
    return this.store.get();
  }

  async updateConfig(config: Partial<AdminEmailConfig>, updatedBy: string): Promise<void> {
    await this.store.set({
      ...config,
      updated_at: new Date().toISOString(),
      updated_by: updatedBy,
    });
  }
}
