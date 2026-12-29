import { doc, setDoc, getDoc } from 'firebase/firestore';
import { firestore } from '@/domains/auth/services/firebaseClient';
import { userService } from './UserService';
import { createUserProfileCore, type CreateUserProfileStore } from './createUserProfile.core';
import type { FirebaseUser } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';

/**
 * Cria perfil no Firestore com UID do Firebase Auth.
 * Usa merge:true — nunca sobrescreve dados existentes.
 * Resgata perfil provisório se o email já existir com outro UID.
 */
export async function createUserProfile(
  uid: string,
  name: string,
  email: string,
  role: Role,
  photo_url: string | null = null,
  birthdate?: string,
  deps?: CreateUserProfileStore,
): Promise<FirebaseUser> {
  return createUserProfileCore(
    deps ?? {
      getByUid: async (targetUid) => {
        const existingDoc = await getDoc(doc(firestore, 'users', targetUid));
        return existingDoc.exists() ? (existingDoc.data() as FirebaseUser) : null;
      },
      findByEmail: (targetEmail) => userService.getUserByEmail(targetEmail),
      deleteProvisionalById: (id) => userService.delete(id),
      saveProfile: async (targetUid, userData) => {
        await setDoc(doc(firestore, 'users', targetUid), userData, { merge: true });
      },
    },
    uid,
    name,
    email,
    role,
    photo_url,
    birthdate,
  );
}
