// Firebase Authentication. These web settings are meant to be public.
import { initializeApp } from 'firebase/app';
import {
  GithubAuthProvider, GoogleAuthProvider, OAuthProvider, createUserWithEmailAndPassword,
  getAuth, signInWithEmailAndPassword, signInWithPopup, updateProfile, type UserCredential,
} from 'firebase/auth';

const auth = getAuth(initializeApp({
  apiKey: 'AIzaSyAzLAXUqfa0oT09lk2oGEEDofBadv900DE',
  authDomain: 'thumbcraft-amaankhan.firebaseapp.com',
  projectId: 'thumbcraft-amaankhan',
  appId: '1:731183287885:web:cb5ca9481b4ddca27b9604',
}));

const MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'This email is already registered. Sign in instead.',
  'auth/invalid-credential': 'Invalid email or password.',
  'auth/operation-not-allowed': 'This sign-in method is not turned on in Firebase.',
  'auth/unauthorized-domain': 'Add this website to Firebase authorized domains.',
  'auth/account-exists-with-different-credential': 'This email uses another sign-in method. Use that one.',
  'auth/popup-blocked': 'Allow pop-ups for this site and try again.',
  'auth/popup-closed-by-user': 'Sign-in window was closed.',
};

async function token(pending: Promise<UserCredential>): Promise<string> {
  try {
    return await (await pending).user.getIdToken();
  } catch (error) {
    const code = (error as { code?: string }).code || '';
    throw new Error(MESSAGES[code] || (error as Error).message);
  }
}

export const PROVIDERS = ['Google', 'GitHub', 'Apple'] as const;
export type ProviderName = (typeof PROVIDERS)[number];

export function firebaseProvider(name: ProviderName): Promise<string> {
  const provider = name === 'Google' ? new GoogleAuthProvider()
    : name === 'GitHub' ? new GithubAuthProvider() : new OAuthProvider('apple.com');
  return token(signInWithPopup(auth, provider));
}

export const firebaseSignIn = (email: string, password: string) =>
  token(signInWithEmailAndPassword(auth, email, password));

export function firebaseRegister(name: string, email: string, password: string): Promise<string> {
  return token(createUserWithEmailAndPassword(auth, email, password).then(async (result) => {
    await updateProfile(result.user, { displayName: name });
    await result.user.getIdToken(true);
    return result;
  }));
}
