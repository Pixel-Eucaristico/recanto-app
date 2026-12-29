import type { ModConfig } from '@/types/cms-types';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export class ModConfigServiceCore {
  constructor(private readonly store: Pick<FirebaseServiceStore<ModConfig>, 'queryByField'>) {}

  async listByCategory(category: string): Promise<ModConfig[]> {
    return this.store.queryByField('category', category);
  }

  async getByModId(modId: string): Promise<ModConfig | null> {
    const configs = await this.store.queryByField('id', modId);
    return configs[0] || null;
  }
}
