import { doc, setDoc, getDoc } from 'firebase/firestore';
import { firestore } from '@/domains/auth/services/firebaseClient';
import { userService } from './UserService';
import { createUserProfileCore } from './createUserProfile.core';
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
): Promise<FirebaseUser> {
  const userRef = doc(firestore, 'users', uid);

  return createUserProfileCore(
    {
      getByUid: async () => {
        const existingDoc = await getDoc(userRef);
        return existingDoc.exists() ? (existingDoc.data() as FirebaseUser) : null;
      },
      findByEmail: (targetEmail) => userService.getUserByEmail(targetEmail),
      deleteProvisionalById: (id) => userService.delete(id),
      saveProfile: async (_targetUid, userData) => {
        await setDoc(userRef, userData, { merge: true });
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
