'use client';

import { createContext, useContext } from 'react';
import type { Role } from '@/features/auth/types/user';
import type { FirebaseUser } from '@/types/firebase-entities';

export interface AuthContextProps {
  user: FirebaseUser | null;
  authProviders: string[];
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    name: string,
    role?: Role,
    birthdate?: string,
  ) => Promise<void>;
  loginWithProvider: (provider: 'google' | 'facebook' | 'twitter') => Promise<void>;
  linkGoogleAccount: () => Promise<void>;
  createLocalPassword: (password: string) => Promise<void>;
  loginAs: (role: Role) => Promise<void>;
  logout: () => Promise<void>;
  can: (feature: string) => boolean;
  loading: boolean;
  /** Features por role vindas de `permissions_config` (Firestore). Sobrepõem os defaults. */
  dynamicPermissions: Record<string, string[]>;
  /** False enquanto `permissions_config` ainda não respondeu — evita flash de "sem acesso". */
  permissionsLoaded: boolean;
}

export const AuthContext = createContext<AuthContextProps | undefined>(undefined);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
