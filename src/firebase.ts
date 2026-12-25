import { initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInAnonymously,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

let authReadyPromise: Promise<User | null> | null = null;
let authErrorMessage: string | null = null;
let adminRestrictedLogged = false;

export const FIREBASE_AUTH_PROVIDERS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`;

export function getAuthError(): string | null {
  return authErrorMessage;
}

/**
 * Ensures the client is signed in via Firebase Anonymous Authentication.
 * Shares a single in-flight promise so concurrent listeners or mutations
 * wait for one sign-in rather than triggering duplicate requests.
 */
export function ensureAnonymousAuth(): Promise<User | null> {
  if (auth.currentUser) {
    authErrorMessage = null;
    return Promise.resolve(auth.currentUser);
  }
  if (authReadyPromise) {
    return authReadyPromise;
  }

  authReadyPromise = new Promise<User | null>((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        unsubscribe();
        authErrorMessage = null;
        resolve(user);
        return;
      }
      try {
        const cred = await signInAnonymously(auth);
        unsubscribe();
        authErrorMessage = null;
        resolve(cred.user);
      } catch (err) {
        unsubscribe();
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';

        if (
          code === 'auth/admin-restricted-operation' ||
          code === 'auth/operation-not-allowed'
        ) {
          authErrorMessage = `Anonymous Authentication is disabled for project ${firebaseConfig.projectId}. Enable it at ${FIREBASE_AUTH_PROVIDERS_URL} and reload.`;
          if (!adminRestrictedLogged) {
            adminRestrictedLogged = true;
            console.warn(authErrorMessage);
          }
          // Keep authReadyPromise resolved to null so we do not spam failed auth calls
          resolve(null);
          return;
        }

        authReadyPromise = null;
        authErrorMessage =
          err instanceof Error ? err.message : 'Anonymous sign-in failed.';
        console.warn('Anonymous sign-in failed:', authErrorMessage);
        resolve(null);
      }
    });
  });

  return authReadyPromise;
}
