import { BaseFirebaseService } from './BaseFirebaseService';
import { ContentPageServiceCore } from './ContentPageService.core';
import type { CMSPage } from '@/types/cms-types';

class ContentPageService extends BaseFirebaseService<CMSPage> {
  private readonly core = new ContentPageServiceCore(this);

  constructor() {
    super('content_pages');
  }

  async getAll(): Promise<CMSPage[]> {
    return this.core.getAll();
  }

  async getBySlug(slug: string): Promise<CMSPage | null> {
    return this.core.getBySlug(slug);
  }

  async listPublished(): Promise<CMSPage[]> {
    return this.core.listPublished();
  }

  async listPublic(): Promise<CMSPage[]> {
    return this.core.listPublic();
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    return this.core.slugExists(slug, excludeId);
  }
}

export const contentPageService = new ContentPageService();
