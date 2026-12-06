import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type AuthCredential,
  type User,
} from 'firebase/auth';

// Firebase Web config is a public client identifier, not a secret.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'AIzaSyBIWKT7q0Fk8Ac_EITrqpKK56eK_fzHNs4',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'experiment-design-studio.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'experiment-design-studio',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'experiment-design-studio.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '638775074309',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '1:638775074309:web:26d756d9d3efda8e79c66c',
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function signInWithGoogle(): Promise<User> {
  await setPersistence(auth, browserLocalPersistence);
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, googleProvider);
    }
    throw error;
  }
}

export function googleCredentialFromError(error: unknown): AuthCredential | null {
  return GoogleAuthProvider.credentialFromError(
    error as Parameters<typeof GoogleAuthProvider.credentialFromError>[0],
  );
}

export async function linkGoogleCredential(user: User, credential: AuthCredential): Promise<User> {
  const result = await linkWithCredential(user, credential);
  return result.user;
}

export async function completeGoogleRedirect(): Promise<User | null> {
  const result = await getRedirectResult(auth);
  return result?.user ?? null;
}

export async function signInWithEmailPassword(email: string, password: string): Promise<User> {
  await setPersistence(auth, browserLocalPersistence);
  const result = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  return result.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(listener: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, listener);
}

export async function currentIdToken(force = false): Promise<string | null> {
  return auth.currentUser?.getIdToken(force) ?? null;
}
