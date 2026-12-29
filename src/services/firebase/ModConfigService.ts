import { BaseFirebaseService } from './BaseFirebaseService';
import { ModConfigServiceCore } from './ModConfigService.core';
import type { ModConfig } from '@/types/cms-types';

class ModConfigService extends BaseFirebaseService<ModConfig> {
  private readonly core = new ModConfigServiceCore(this);

  constructor() {
    super('mods_configs');
  }

  async listByCategory(category: string): Promise<ModConfig[]> {
    return this.core.listByCategory(category);
  }

  async getByModId(modId: string): Promise<ModConfig | null> {
    return this.core.getByModId(modId);
  }
}

export const modConfigService = new ModConfigService();
