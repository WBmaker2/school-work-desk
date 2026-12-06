import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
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
