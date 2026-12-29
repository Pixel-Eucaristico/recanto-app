import {
  auth,
  googleProvider,
  facebookProvider,
  twitterProvider,
} from '@/domains/auth/services/firebaseClient';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type AuthProvider,
  linkWithPopup,
  updatePassword,
} from 'firebase/auth';
import { userService } from './UserService';
import { createUserProfile } from './createUserProfile';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';

export interface AuthUserMinimal {
  uid: string;
  displayName?: string | null;
  email?: string | null;
  photoURL?: string | null;
}

export interface AuthServiceOps {
  getCurrentAuthUser(): AuthUserMinimal | null;
  createUserWithEmail(email: string, password: string): Promise<{ user: AuthUserMinimal }>;
  signInWithEmail(email: string, password: string): Promise<{ user: AuthUserMinimal }>;
  signInWithProviderPopup(providerName: 'google' | 'facebook' | 'twitter'): Promise<{
    user: AuthUserMinimal;
  }>;
  linkCurrentWithGoogle(): Promise<void>;
  updateCurrentPassword(password: string): Promise<void>;
  signOutCurrent(): Promise<void>;
  onAuthChanged(cb: (user: AuthUserMinimal | null) => void): () => void;
  getUserDoc(uid: string): Promise<FirebaseUser | null>;
  updateUserDoc(uid: string, data: Partial<FirebaseUser>): Promise<unknown>;
  createUserProfileFn(
    uid: string,
    name: string,
    email: string,
    role: Role,
    photoUrl?: string | null,
    birthdate?: string,
  ): Promise<FirebaseUser>;
}

const defaultAuthServiceOps: AuthServiceOps = {
  getCurrentAuthUser: () => auth.currentUser,
  createUserWithEmail: (email, password) => createUserWithEmailAndPassword(auth, email, password),
  signInWithEmail: (email, password) => signInWithEmailAndPassword(auth, email, password),
  signInWithProviderPopup: (providerName) => {
    const providerMap: Record<string, AuthProvider> = {
      google: googleProvider,
      facebook: facebookProvider,
      twitter: twitterProvider,
    };
    const provider = providerMap[providerName];
    if (!provider) throw new Error('Provedor inválido');
    return signInWithPopup(auth, provider);
  },
  linkCurrentWithGoogle: async () => {
    if (!auth.currentUser) throw new Error('Nenhum usuário logado');
    await linkWithPopup(auth.currentUser, googleProvider);
  },
  updateCurrentPassword: async (password) => {
    if (!auth.currentUser) throw new Error('Nenhum usuário logado');
    await updatePassword(auth.currentUser, password);
  },
  signOutCurrent: () => signOut(auth),
  onAuthChanged: (cb) => onAuthStateChanged(auth, cb),
  getUserDoc: (uid) => userService.get(uid),
  updateUserDoc: (uid, data) => userService.update(uid, data),
  createUserProfileFn: (uid, name, email, role, photoUrl, birthdate) =>
    createUserProfile(uid, name, email, role, photoUrl, birthdate),
};

const DEV_LOG = process.env.NODE_ENV !== 'production';
const devLog = (...args: unknown[]) => {
  if (DEV_LOG) console.log(...args);
};
const devWarn = (...args: unknown[]) => {
  if (DEV_LOG) console.warn(...args);
};

function getErrorInfo(error: unknown): { message?: string; code?: string } {
  if (error instanceof Error) {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
    return { message: error.message, code };
  }
  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    return {
      message: typeof record.message === 'string' ? record.message : undefined,
      code: typeof record.code === 'string' ? record.code : undefined,
    };
  }
  return {};
}

export class AuthService {
  constructor(private readonly ops: AuthServiceOps = defaultAuthServiceOps) {}

  async register(
    email: string,
    password: string,
    name: string,
    role: Role = 'visitante',
    birthdate?: string,
  ): Promise<FirebaseUser> {
    try {
      const { user } = await this.ops.createUserWithEmail(email, password);
      return await this.ops.createUserProfileFn(user.uid, name, email, role, null, birthdate);
    } catch (error: unknown) {
      console.error('Error registering user:', error);
      throw new Error(getErrorInfo(error).message || 'Erro ao registrar usuário');
    }
  }

  async login(email: string, password: string): Promise<FirebaseUser | null> {
    try {
      const {
        user: { uid, displayName, email: userEmail },
      } = await this.ops.signInWithEmail(email, password);
      try {
        const user = await this.ops.getUserDoc(uid);
        if (user) return user;
        devLog(`[AuthService] Criando perfil inicial para: ${uid}`);
        return await this.ops.createUserProfileFn(
          uid,
          displayName || userEmail!.split('@')[0],
          userEmail!,
          'visitante',
        );
      } catch (firestoreError: unknown) {
        console.error(
          '[AuthService] Firestore offline no login:',
          getErrorInfo(firestoreError).message,
        );
        return {
          id: uid,
          name: displayName || userEmail!.split('@')[0],
          email: userEmail!,
          role: null,
          photo_url: null,
          created_at: new Date().toISOString(),
        };
      }
    } catch (error: unknown) {
      console.error('Error logging in:', error);
      throw new Error(getErrorInfo(error).message || 'Erro ao fazer login');
    }
  }

  async loginWithProvider(providerName: 'google' | 'facebook' | 'twitter'): Promise<FirebaseUser> {
    try {
      const {
        user: { uid, displayName, email, photoURL },
      } = await this.ops.signInWithProviderPopup(providerName);
      try {
        const user = await this.ops.getUserDoc(uid);
        if (user) return user;
        return await this.ops.createUserProfileFn(
          uid,
          displayName || email!.split('@')[0],
          email!,
          'visitante',
          photoURL || null,
        );
      } catch (firestoreError: unknown) {
        console.error(
          '[AuthService] Firestore offline no login social:',
          getErrorInfo(firestoreError).message,
        );
        return {
          id: uid,
          name: displayName || email!.split('@')[0],
          email: email!,
          role: null,
          photo_url: photoURL || null,
          created_at: new Date().toISOString(),
        };
      }
    } catch (error: unknown) {
      console.error('Error logging in with provider:', error);
      const { code, message } = getErrorInfo(error);
      if (code === 'auth/popup-blocked')
        throw new Error('O popup foi bloqueado pelo navegador. Permita popups e tente novamente.');
      if (code === 'auth/account-exists-with-different-credential')
        throw new Error(
          'Este email já está cadastrado. Faça login com sua senha e vincule a conta no Perfil.',
        );
      throw new Error(message || 'Erro ao fazer login com provedor');
    }
  }

  async linkGoogleAccount(): Promise<void> {
    try {
      await this.ops.linkCurrentWithGoogle();
      devLog('✅ [AuthService] Conta Google vinculada.');
    } catch (error: unknown) {
      console.error('Error linking Google account:', error);
      const { code, message } = getErrorInfo(error);
      if (code === 'auth/popup-blocked') throw new Error('O popup foi bloqueado pelo navegador.');
      throw new Error(message || 'Erro ao vincular conta Google');
    }
  }

  async createLocalPassword(password: string): Promise<void> {
    try {
      await this.ops.updateCurrentPassword(password);
    } catch (error: unknown) {
      console.error('Error creating local password:', error);
      throw new Error(getErrorInfo(error).message || 'Erro ao criar senha local');
    }
  }

  async logout(): Promise<void> {
    try {
      await this.ops.signOutCurrent();
    } catch (error) {
      console.error('Error logging out:', error);
      throw error;
    }
  }

  onAuthStateChange(callback: (user: FirebaseUser | null) => void): () => void {
    return this.ops.onAuthChanged(async (firebaseUser) => {
      if (!firebaseUser) {
        devLog(`🔓 [AuthService] Usuário deslogado`);
        callback(null);
        return;
      }

      devLog(`🔄 [AuthService] onAuthStateChange: ${firebaseUser.uid}`);
      try {
        const user = await this.ops.getUserDoc(firebaseUser.uid);
        if (user) {
          devLog(`✅ [AuthService] Usuário: ${user.email}, role: ${user.role}`);
          callback(user);
          return;
        }

        devWarn(
          `⚠️ [AuthService] Não encontrado no Firestore — criando perfil: ${firebaseUser.uid}`,
        );
        const newUser = await this.ops.createUserProfileFn(
          firebaseUser.uid,
          firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuário',
          firebaseUser.email || '',
          'visitante',
          firebaseUser.photoURL || null,
        );
        callback(newUser);
      } catch (error: unknown) {
        console.error(`❌ [AuthService] Firestore offline:`, getErrorInfo(error).message);
        callback({
          id: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Usuário',
          email: firebaseUser.email || '',
          role: null,
          photo_url: firebaseUser.photoURL || null,
          created_at: new Date().toISOString(),
        });
      }
    });
  }

  async getCurrentUser(): Promise<FirebaseUser | null> {
    const firebaseUser = this.ops.getCurrentAuthUser();
    if (!firebaseUser) return null;
    try {
      const user = await this.ops.getUserDoc(firebaseUser.uid);
      if (user) return user;
      if (firebaseUser.email)
        return await this.ops.createUserProfileFn(
          firebaseUser.uid,
          firebaseUser.displayName || firebaseUser.email.split('@')[0],
          firebaseUser.email,
          'visitante',
          firebaseUser.photoURL || null,
        );
    } catch (error: unknown) {
      console.error('[AuthService] Erro ao buscar usuário atual:', getErrorInfo(error).message);
    }
    return null;
  }

  async updateProfilePicture(uid: string, photoUrl: string): Promise<void> {
    try {
      await this.ops.updateUserDoc(uid, { photo_url: photoUrl });
    } catch (error) {
      console.error('Error updating profile picture:', error);
      throw error;
    }
  }
}

export const authService = new AuthService();
export default authService;
