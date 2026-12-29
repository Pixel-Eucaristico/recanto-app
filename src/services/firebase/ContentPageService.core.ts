import type { CMSPage } from '@/types/cms-types';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export class ContentPageServiceCore {
  constructor(
    protected readonly store: Pick<FirebaseServiceStore<CMSPage>, 'list' | 'queryByField'>,
  ) {}

  async getAll(): Promise<CMSPage[]> {
    return this.store.list('created_at', 'desc');
  }

  async getBySlug(slug: string): Promise<CMSPage | null> {
    const pages = await this.store.queryByField('slug', slug);
    return pages[0] || null;
  }

  async listPublished(): Promise<CMSPage[]> {
    return this.store.queryByField('is_published', true);
  }

  async listPublic(): Promise<CMSPage[]> {
    const pages = await this.listPublished();
    return pages.filter((p) => !p.target_audience || p.target_audience.includes(null));
  }

  async slugExists(slug: string, excludeId?: string): Promise<boolean> {
    const pages = await this.store.queryByField('slug', slug);
    if (excludeId) {
      return pages.some((p) => p.id !== excludeId);
    }
    return pages.length > 0;
  }
}
