import { userService } from '@/services/firebase';
import { FirebaseUser } from '@/types/firebase-entities';
import { Role } from '@/features/auth/types/user';

export interface User {
  id?: string;
  name: string;
  email: string;
  role?: string;
  created_at?: string;
}

export const User = {
  async list(orderBy?: string): Promise<FirebaseUser[]> {
    return userService.list(orderBy);
  },

  async get(id: string): Promise<FirebaseUser | null> {
    return userService.get(id);
  },

  async create(data: Omit<FirebaseUser, 'id' | 'created_at'>): Promise<FirebaseUser> {
    return userService.create({ ...data, created_at: new Date().toISOString() });
  },

  async update(id: string, data: Partial<FirebaseUser>): Promise<FirebaseUser | null> {
    return userService.update(id, data);
  },

  async delete(id: string): Promise<void> {
    return userService.delete(id);
  },

  async getUserByEmail(email: string): Promise<FirebaseUser | null> {
    return userService.getUserByEmail(email);
  },

  async getUsersByRole(role: Role): Promise<FirebaseUser[]> {
    return userService.getUsersByRole(role);
  },
};
