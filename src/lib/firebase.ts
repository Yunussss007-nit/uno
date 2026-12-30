import { getApp, getApps, initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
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
  path: string | null,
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
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

void testConnection();

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  gamesPlayed: number;
  turupWins: number;
  unoWins: number;
}

export async function signInWithGoogle(): Promise<User> {
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

function sanitizeDisplayName(raw: string | null | undefined): string {
  const trimmed = (raw ?? "").trim().slice(0, 64);
  return trimmed || "Player";
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  const displayName = sanitizeDisplayName(user.displayName);
  const photoURL = user.photoURL ? user.photoURL.slice(0, 512) : undefined;

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        uid: user.uid,
        displayName,
        gamesPlayed: 0,
        turupWins: 0,
        unoWins: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoURL) payload.photoURL = photoURL;
      await setDoc(ref, payload);
      return {
        uid: user.uid,
        displayName,
        photoURL,
        gamesPlayed: 0,
        turupWins: 0,
        unoWins: 0,
      };
    }

    const data = snap.data();
    return {
      uid: user.uid,
      displayName: typeof data.displayName === "string" ? data.displayName : displayName,
      photoURL: typeof data.photoURL === "string" ? data.photoURL : photoURL,
      gamesPlayed: typeof data.gamesPlayed === "number" ? data.gamesPlayed : 0,
      turupWins: typeof data.turupWins === "number" ? data.turupWins : 0,
      unoWins: typeof data.unoWins === "number" ? data.unoWins : 0,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function recordMatchResult(
  uid: string,
  game: "turup" | "uno",
  won: boolean,
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);
  try {
    const updates: Record<string, unknown> = {
      gamesPlayed: increment(1),
      updatedAt: serverTimestamp(),
    };
    if (won && game === "turup") updates.turupWins = increment(1);
    if (won && game === "uno") updates.unoWins = increment(1);
    await updateDoc(ref, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
