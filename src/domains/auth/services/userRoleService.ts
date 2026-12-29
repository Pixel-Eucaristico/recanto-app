import { database } from '@/lib/firebase';
import { ref, set, get, child } from 'firebase/database';
import type { Role } from '@/features/auth/types/user';
import { createUserRoleService, type UserRoleStore } from './userRoleService.core';

export { createUserRoleService, type UserRoleStore };

const firebaseUserRoleStore: UserRoleStore = {
  async setRole(userId: string, role: Role): Promise<void> {
    const userRoleRef = ref(database, `users/${userId}/role`);
    await set(userRoleRef, role);
  },
  async getRole(userId: string): Promise<Role | null> {
    const dbRef = ref(database);
    const snapshot = await get(child(dbRef, `users/${userId}/role`));
    return snapshot.exists() ? (snapshot.val() as Role) : null;
  },
};

/**
 * Serviço para gerenciar cargos de usuários no Firebase Realtime Database
 */
const userRoleService = createUserRoleService(firebaseUserRoleStore);

export default userRoleService;
