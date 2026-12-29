import type { Material } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export class MaterialServiceCore {
  constructor(
    protected readonly store: Pick<
      FirebaseServiceStore<Material>,
      'queryByField' | 'queryWithFilters'
    >,
  ) {}

  async getMaterialsByCategory(category: Material['category']): Promise<Material[]> {
    return this.store.queryByField('category', category);
  }

  async getMaterialsByType(type: Material['type']): Promise<Material[]> {
    return this.store.queryByField('type', type);
  }

  async getMaterialsByRole(role: Role): Promise<Material[]> {
    return this.store.queryWithFilters([
      { field: 'target_audience', operator: 'array-contains', value: role },
    ]);
  }

  async getMaterialsByCreator(creatorId: string): Promise<Material[]> {
    return this.store.queryByField('created_by', creatorId);
  }
}
