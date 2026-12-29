import type { FirebaseUser } from '@/types/firebase-entities';
import type { Role } from '@/features/auth/types/user';

export interface CreateUserProfileStore {
  getByUid(uid: string): Promise<FirebaseUser | null>;
  findByEmail(email: string): Promise<FirebaseUser | null>;
  deleteProvisionalById(id: string): Promise<void>;
  saveProfile(uid: string, userData: FirebaseUser): Promise<void>;
}

export async function createUserProfileCore(
  store: CreateUserProfileStore,
  uid: string,
  name: string,
  email: string,
  role: Role,
  photo_url: string | null = null,
  birthdate?: string,
  now: () => Date = () => new Date(),
): Promise<FirebaseUser> {
  const existingUser = await store.getByUid(uid);
  if (existingUser) {
    return existingUser;
  }

  let finalRole = role;
  let finalFeatures: string[] | undefined;
  let finalPhone: string | undefined;

  try {
    const existingByEmail = await store.findByEmail(email);
    if (existingByEmail && existingByEmail.id !== uid) {
      if (existingByEmail.role) finalRole = existingByEmail.role as Role;
      if (existingByEmail.features) finalFeatures = existingByEmail.features;
      if (existingByEmail.phone) finalPhone = existingByEmail.phone;
      await store.deleteProvisionalById(existingByEmail.id);
    }
  } catch (err) {
    console.error('[AuthService] Erro ao resgatar perfil provisório:', err);
  }

  const userData: FirebaseUser = {
    id: uid,
    name,
    email,
    role: finalRole,
    photo_url: photo_url || null,
    created_at: now().toISOString(),
  };
  if (finalFeatures) userData.features = finalFeatures;
  if (finalPhone) userData.phone = finalPhone;
  if (birthdate) userData.birthdate = birthdate;

  await store.saveProfile(uid, userData);
  return userData;
}
