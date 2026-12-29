import type { CMSPage } from '@/types/cms-types';

export interface ContentPageServerStore {
  queryBySlug(slug: string): Promise<CMSPage | null>;
  queryPublished(): Promise<CMSPage[]>;
  getById(pageId: string): Promise<CMSPage | null>;
}

export class ContentPageServerServiceCore {
  constructor(private readonly store: ContentPageServerStore) {}

  async getBySlug(slug: string): Promise<CMSPage | null> {
    try {
      return await this.store.queryBySlug(slug);
    } catch (error) {
      console.error(`Erro ao buscar página com slug "${slug}":`, error);
      return null;
    }
  }

  async listPublished(): Promise<CMSPage[]> {
    try {
      return await this.store.queryPublished();
    } catch (error) {
      console.error('Erro ao listar páginas publicadas:', error);
      return [];
    }
  }

  async getById(pageId: string): Promise<CMSPage | null> {
    try {
      return await this.store.getById(pageId);
    } catch (error) {
      console.error('Erro ao buscar página por ID:', error);
      return null;
    }
  }
}
