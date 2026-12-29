import type { Role } from '@/features/auth/types/user';

export interface UserRoleStore {
  setRole(userId: string, role: Role): Promise<void>;
  getRole(userId: string): Promise<Role | null>;
}

export function createUserRoleService(store: UserRoleStore) {
  return {
    async setUserRole(userId: string, role: Role): Promise<void> {
      try {
        await store.setRole(userId, role);
      } catch (error) {
        console.error('Erro ao definir cargo do usuário:', error);
        throw error;
      }
    },

    async getUserRole(userId: string): Promise<Role | null> {
      try {
        return await store.getRole(userId);
      } catch (error) {
        console.error('Erro ao obter cargo do usuário:', error);
        return null;
      }
    },

    async hasRole(userId: string, role: Role): Promise<boolean> {
      const userRole = await this.getUserRole(userId);
      return userRole === role;
    },

    async isAdmin(userId: string): Promise<boolean> {
      return await this.hasRole(userId, 'admin');
    },
  };
}
