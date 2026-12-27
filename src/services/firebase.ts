import { initializeApp, getApps } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

// CRITICAL: Always pass firestoreDatabaseId explicitly — never rely on (default).
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function formatFirebaseAuthError(err: unknown, isAdminMode = false): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not authorized for Google popup login. Use Phone/Gmail + Password above, or add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/operation-not-allowed' || msg.includes('auth/operation-not-allowed')) {
    return 'Email/Password login is not enabled yet in Firebase Console. Open Authentication → Sign-in method → enable "Email/Password", then try again.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    if (isAdminMode) {
      return 'Admin password does not match Firebase Authentication (or no password is set for this email yet). Use "Sign in with Google" above, or click "Set / Reset Password via Email" below.';
    }
    return 'Invalid phone number/Gmail or password. If you are new, switch to Create Account.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account already exists with this phone number or Gmail. Switch to Sign In.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/invalid-email') {
    return 'Enter a valid Gmail address or phone number (at least 6 digits).';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before finishing.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Browser blocked the Google sign-in popup. Please allow popups or use Phone/Gmail + Password.';
  }
  return msg;
}

export function identifierToAuthEmail(identifierRaw: string): {
  authEmail: string;
  isPhone: boolean;
  displayPhone: string;
  displayEmail: string;
} {
  const clean = identifierRaw.trim();
  if (clean.includes('@')) {
    const lower = clean.toLowerCase();
    return {
      authEmail: lower,
      isPhone: false,
      displayPhone: '',
      displayEmail: lower,
    };
  }
  const digits = clean.replace(/\D/g, '');
  if (digits.length < 6) {
    throw new Error('Enter a valid Gmail address or phone number (at least 6 digits).');
  }
  const authEmail = `p${digits}@phone.stylezonesaloon.com`;
  return {
    authEmail,
    isPhone: true,
    displayPhone: clean,
    displayEmail: authEmail,
  };
}

export async function signInWithIdentifierPassword(
  identifierRaw: string,
  password: string,
  isAdminMode = false
): Promise<User> {
  const { authEmail } = identifierToAuthEmail(identifierRaw);
  try {
    const cred = await signInWithEmailAndPassword(auth, authEmail, password);
    return cred.user;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err, isAdminMode));
  }
}

export async function sendAdminPasswordReset(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('Enter a valid admin email address first.');
  }
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err, true));
  }
}

export async function registerWithIdentifierPassword(
  identifierRaw: string,
  password: string,
  displayName?: string
): Promise<{
  user: User;
  isPhone: boolean;
  displayPhone: string;
  displayEmail: string;
}> {
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const { authEmail, isPhone, displayPhone, displayEmail } =
    identifierToAuthEmail(identifierRaw);
  try {
    const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
    if (displayName?.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 100) }).catch(
        () => {}
      );
    }
    return { user: cred.user, isPhone, displayPhone, displayEmail };
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function signInWithGoogleAccount(): Promise<User> {
  const googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}
