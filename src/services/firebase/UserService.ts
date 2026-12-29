import { BaseFirebaseService, type BaseFirebaseOps } from './BaseFirebaseService';
import { UserServiceCore } from './UserService.core';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';

export class UserService extends BaseFirebaseService<FirebaseUser> {
  private readonly core = new UserServiceCore(this);

  constructor(ops?: BaseFirebaseOps) {
    super('users', ops);
  }

  async getUserByEmail(email: string): Promise<FirebaseUser | null> {
    return this.core.getUserByEmail(email);
  }

  async getUsersByRole(role: Role): Promise<FirebaseUser[]> {
    return this.core.getUsersByRole(role);
  }

  async getRecantianosByMissionario(missionarioId: string): Promise<FirebaseUser[]> {
    return this.core.getRecantianosByMissionario(missionarioId);
  }

  async getFilhoRecantiano(paiId: string): Promise<FirebaseUser | null> {
    return this.core.getFilhoRecantiano(paiId);
  }

  async updateRole(userId: string, role: Role): Promise<FirebaseUser | null> {
    return this.core.updateRole(userId, role);
  }

  async vincularRecantianoAMissionario(
    recantianoId: string,
    missionarioId: string,
  ): Promise<FirebaseUser | null> {
    return this.core.vincularRecantianoAMissionario(recantianoId, missionarioId);
  }

  async vincularPaiAFilho(paiId: string, filhoRecantianoId: string): Promise<FirebaseUser | null> {
    return this.core.vincularPaiAFilho(paiId, filhoRecantianoId);
  }
}

export const userService = new UserService();
export default userService;
