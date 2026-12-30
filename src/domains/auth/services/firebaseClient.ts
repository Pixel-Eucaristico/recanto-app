import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  FacebookAuthProvider,
  TwitterAuthProvider,
  signInWithPopup,
  User as FirebaseUser,
} from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import { getFirestore } from 'firebase/firestore';
import type { Analytics } from 'firebase/analytics';

// ----------------------------------------------------
// Verificação de variáveis de ambiente (apenas em desenvolvimento)
// ----------------------------------------------------
if (process.env.NODE_ENV === 'development') {
  const requiredEnv = [
    'NEXT_PUBLIC_FIREBASE_API_KEY',
    'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
    'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
    'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
    'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
    'NEXT_PUBLIC_FIREBASE_APP_ID',
    'NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID',
    'NEXT_PUBLIC_FIREBASE_DATABASE_URL',
  ];

  const missing = requiredEnv.filter((key) => !process.env[key]);
  if (missing.length > 0 && typeof window !== 'undefined') {
    console.warn(
      `[Firebase] ${missing.length} variáveis de ambiente não definidas no client:`,
      missing,
    );
  } else if (typeof window !== 'undefined') {
    console.log(
      `[Firebase] Client inicializado para o projeto: ${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}`,
    );
  }
}

// ----------------------------------------------------
// Configuração Firebase
// ----------------------------------------------------
const firebaseConfig = {
  apiKey: (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '').replace(/"/g, '').trim(),
  authDomain: (process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || '').replace(/"/g, '').trim(),
  databaseURL: (process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL || '').replace(/"/g, '').trim(),
  projectId: (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || '').replace(/"/g, '').trim(),
  storageBucket: (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || '').replace(/"/g, '').trim(),
  messagingSenderId: (process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '')
    .replace(/"/g, '')
    .trim(),
  appId: (process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '').replace(/"/g, '').trim(),
  measurementId: (process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '').replace(/"/g, '').trim(),
};

// Evita reinicializar Firebase no hot reload do Next.js
const app = !getApps().length ? initializeApp(firebaseConfig) : getApps()[0];

// ----------------------------------------------------
// Serviços Firebase
// ----------------------------------------------------
export const auth = getAuth(app);
export const database = firebaseConfig.databaseURL ? getDatabase(app) : null; // Realtime Database (legacy)
export const firestore = getFirestore(app); // Firestore (novo!)
// Analytics is loaded lazily after the page is idle: the eager `getAnalytics(app)`
// injected Google Tag Manager (~167 kB) into the critical path of every page.
export let analytics: Analytics | null = null;
if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
  const initAnalytics = () => {
    import('firebase/analytics')
      .then(async ({ getAnalytics, isSupported }) => {
        if (await isSupported()) analytics = getAnalytics(app);
      })
      .catch(() => {});
  };
  const scheduleInit = () => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(initAnalytics, { timeout: 5000 });
    } else {
      const id = setTimeout(initAnalytics, 3000);
      if (typeof id === 'object' && id !== null && 'unref' in id) {
        (id as { unref: () => void }).unref();
      }
    }
  };
  if (document.readyState === 'complete') scheduleInit();
  else window.addEventListener('load', scheduleInit, { once: true });
}

// ----------------------------------------------------
// Provedores de Auth
// ----------------------------------------------------
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();
export const twitterProvider = new TwitterAuthProvider();

// ----------------------------------------------------
// Funções de login
// ----------------------------------------------------
async function formatUser(user: FirebaseUser) {
  return {
    uid: user.uid,
    email: user.email,
    name: user.displayName,
    photo: user.photoURL,
  };
}

export interface FirebaseClientLoginDeps {
  signInWithPopupFn?: typeof signInWithPopup;
  signOutFn?: () => Promise<void>;
}

export async function loginWithGoogle(deps: FirebaseClientLoginDeps = {}) {
  const signIn = deps.signInWithPopupFn ?? signInWithPopup;
  const result = await signIn(auth, googleProvider);
  return formatUser(result.user);
}

export async function loginWithFacebook(deps: FirebaseClientLoginDeps = {}) {
  const signIn = deps.signInWithPopupFn ?? signInWithPopup;
  const result = await signIn(auth, facebookProvider);
  return formatUser(result.user);
}

export async function loginWithTwitter(deps: FirebaseClientLoginDeps = {}) {
  const signIn = deps.signInWithPopupFn ?? signInWithPopup;
  const result = await signIn(auth, twitterProvider);
  return formatUser(result.user);
}

// ----------------------------------------------------
// Função de logout
// ----------------------------------------------------
export async function logout(deps: FirebaseClientLoginDeps = {}) {
  if (deps.signOutFn) {
    await deps.signOutFn();
    return;
  }
  await auth.signOut();
}

export default app;
