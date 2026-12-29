import { BaseFirebaseService, type BaseFirebaseOps } from './BaseFirebaseService';
import { MaterialServiceCore } from './MaterialService.core';
import type { Material } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';

export class MaterialService extends BaseFirebaseService<Material> {
  private readonly core = new MaterialServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('materials', ops);
  }

  async getMaterialsByCategory(category: Material['category']): Promise<Material[]> {
    return this.core.getMaterialsByCategory(category);
  }

  async getMaterialsByType(type: Material['type']): Promise<Material[]> {
    return this.core.getMaterialsByType(type);
  }

  async getMaterialsByRole(role: Role): Promise<Material[]> {
    return this.core.getMaterialsByRole(role);
  }

  async getMaterialsByCreator(creatorId: string): Promise<Material[]> {
    return this.core.getMaterialsByCreator(creatorId);
  }
}

export const materialService = new MaterialService();
export default materialService;
