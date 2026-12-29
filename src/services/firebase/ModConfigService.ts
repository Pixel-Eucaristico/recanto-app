import { BaseFirebaseService, type BaseFirebaseOps } from './BaseFirebaseService';
import { ModConfigServiceCore } from './ModConfigService.core';
import type { ModConfig } from '@/types/cms-types';

export class ModConfigService extends BaseFirebaseService<ModConfig> {
  private readonly core = new ModConfigServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('mods_configs', ops);
  }

  async listByCategory(category: string): Promise<ModConfig[]> {
    return this.core.listByCategory(category);
  }

  async getByModId(modId: string): Promise<ModConfig | null> {
    return this.core.getByModId(modId);
  }
}

export const modConfigService = new ModConfigService();
