import type { FirebaseUser } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';
import type { FirebaseServiceStore } from './BaseFirebaseService.core';

export class UserServiceCore {
  constructor(
    protected readonly store: Pick<
      FirebaseServiceStore<FirebaseUser>,
      'queryByField' | 'get' | 'update'
    >,
  ) {}

  async getUserByEmail(email: string): Promise<FirebaseUser | null> {
    const users = await this.store.queryByField('email', email);
    return users.length > 0 ? users[0] : null;
  }

  async getUsersByRole(role: Role): Promise<FirebaseUser[]> {
    return this.store.queryByField('role', role);
  }

  async getRecantianosByMissionario(missionarioId: string): Promise<FirebaseUser[]> {
    return this.store.queryByField('missionario_responsavel_id', missionarioId);
  }

  async getFilhoRecantiano(paiId: string): Promise<FirebaseUser | null> {
    const pai = await this.store.get(paiId);
    if (pai?.filho_recantiano_id) {
      return this.store.get(pai.filho_recantiano_id);
    }
    return null;
  }

  async updateRole(userId: string, role: Role): Promise<FirebaseUser | null> {
    return this.store.update(userId, { role } as Partial<FirebaseUser>);
  }

  async vincularRecantianoAMissionario(
    recantianoId: string,
    missionarioId: string,
  ): Promise<FirebaseUser | null> {
    return this.store.update(recantianoId, {
      missionario_responsavel_id: missionarioId,
    } as Partial<FirebaseUser>);
  }

  async vincularPaiAFilho(paiId: string, filhoRecantianoId: string): Promise<FirebaseUser | null> {
    return this.store.update(paiId, {
      filho_recantiano_id: filhoRecantianoId,
    } as Partial<FirebaseUser>);
  }
}
