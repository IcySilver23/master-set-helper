// Accounts and shared lists for the Community tab live in Firebase.
// The Firebase web config is public: the browser talks to Firebase with
// the signed-in person's own session, and Firestore rules guard each row.
import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  FacebookAuthProvider,
  GithubAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  TwitterAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getFirestore,
  getDocs,
  limit,
  query,
  updateDoc,
  where,
  type Firestore,
  type Query,
} from "firebase/firestore";

const env = import.meta.env;
const config = {
  apiKey: String(env.VITE_FIREBASE_API_KEY ?? "").trim(),
  authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN ?? "").trim(),
  projectId: String(env.VITE_FIREBASE_PROJECT_ID ?? "").trim(),
  appId: String(env.VITE_FIREBASE_APP_ID ?? "").trim(),
};

/** Email of the site owner: only this account sees the approval tools. */
export const adminEmail = String(env.VITE_ADMIN_EMAIL ?? "").trim().toLowerCase();

/** True when this build has a Firebase project to talk to. */
export const backendReady = !!(config.apiKey && config.projectId && config.appId);

const app: FirebaseApp | null = backendReady ? initializeApp(config) : null;
const auth: Auth | null = app ? getAuth(app) : null;
const db: Firestore | null = app ? getFirestore(app) : null;

const SHELVES = "shelves";

export interface Member {
  id: string;
  name: string;
  email: string;
}

export interface UploadRow {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  author: string;
  accent: string;
  /** JSON of the list recipe: kind, setId, dex, names, series, keys, rule. */
  payload: string;
  ownerId: string;
  approved: boolean;
  createdAt: string;
}

export interface PublishInput {
  title: string;
  subtitle: string;
  description: string;
  author: string;
  accent: string;
  payload: string;
}

function memberOf(user: User): Member {
  const email = user.email ?? "";
  return { id: user.uid, name: user.displayName || email.split("@")[0] || "Collector", email };
}

interface ErrorLike {
  code?: unknown;
  message?: unknown;
}

function explain(cause: unknown): string {
  const error = (typeof cause === "object" && cause !== null ? cause : {}) as ErrorLike;
  const code = String(error.code ?? "");
  const message = cause instanceof Error ? cause.message : String(cause ?? "");
  if (
    code.includes("invalid-credential") ||
    code.includes("wrong-password") ||
    code.includes("user-not-found") ||
    code.includes("invalid-login")
  )
    return "That email and password do not match.";
  if (code.includes("email-already-in-use")) return "An account with that email already exists. Sign in instead.";
  if (code.includes("weak-password")) return "Use a password of at least 8 characters.";
  if (code.includes("invalid-email")) return "Type a valid email address.";
  if (code.includes("network-request-failed"))
    return "Could not reach the account server. Check your connection and try again.";
  if (code.includes("too-many-requests")) return "Too many tries. Wait a few minutes and try again.";
  if (code.includes("operation-not-allowed") || code.includes("configuration-not-found"))
    return "That sign-in option is not turned on in Firebase yet.";
  if (code.includes("popup-closed-by-user") || code.includes("cancelled-popup-request")) return "cancelled-popup";
  if (code.includes("unauthorized-domain"))
    return "This site's address is not on the Firebase sign-in domain list yet.";
  if (code.includes("popup-blocked")) return "Your browser blocked the sign-in window. Let pop-ups show for this site and try again.";
  if (code.includes("account-exists-with-different-credential"))
    return "That email already has an account with another sign-in method. Use that method instead.";
  if (code.includes("permission-denied"))
    return "Firebase did not allow that action. Check the Firestore rules for the shelves collection.";
  if (code.includes("failed-precondition"))
    return "Firebase needs an index for this list. Check the site's Firestore rules and indexes.";
  if (message.includes("not set up")) return message;
  const clean = message
    .replace(/^Firebase:\s*/, "")
    .replace(/\s*\([a-z]+\/[^)]+\)\.?$/, "")
    .trim();
  return clean || "Something went wrong. Try again.";
}

function fail(cause: unknown): never {
  throw new Error(explain(cause));
}

function needAuth(): Auth {
  if (!auth) throw new Error("Accounts are not set up on this site yet.");
  return auth;
}

function needDb(): Firestore {
  if (!db) throw new Error("Accounts are not set up on this site yet.");
  return db;
}

function toUpload(id: string, data: Record<string, unknown>): UploadRow {
  const created = typeof data.createdAt === "number" ? data.createdAt : 0;
  return {
    id,
    title: String(data.title ?? ""),
    subtitle: String(data.subtitle ?? ""),
    description: String(data.description ?? ""),
    author: String(data.author ?? ""),
    accent: String(data.accent ?? "violet"),
    payload: String(data.payload ?? "{}"),
    ownerId: String(data.ownerId ?? ""),
    approved: data.approved === true,
    createdAt: created ? new Date(created).toISOString() : "",
  };
}

async function rowsOf(q: Query): Promise<UploadRow[]> {
  const snap = await getDocs(q);
  const items = snap.docs.map((item) => ({ id: item.id, data: item.data() as Record<string, unknown> }));
  items.sort((a, b) => Number(b.data.createdAt ?? 0) - Number(a.data.createdAt ?? 0));
  return items.map((item) => toUpload(item.id, item.data));
}

/* ------------------------------------------------------------------ account */

export async function currentMember(): Promise<Member | null> {
  if (!auth) return null;
  await auth.authStateReady();
  return auth.currentUser ? memberOf(auth.currentUser) : null;
}

export async function signInMember(email: string, password: string): Promise<Member> {
  const service = needAuth();
  try {
    const result = await signInWithEmailAndPassword(service, email, password);
    return memberOf(result.user);
  } catch (cause) {
    return fail(cause);
  }
}

export async function signUpMember(email: string, password: string, name: string): Promise<Member> {
  const service = needAuth();
  try {
    const result = await createUserWithEmailAndPassword(service, email, password);
    if (name) {
      try {
        await updateProfile(result.user, { displayName: name });
      } catch {
        /* the account works without the display name */
      }
    }
    return memberOf(result.user);
  } catch (cause) {
    return fail(cause);
  }
}

export type SocialProvider = "google" | "github" | "microsoft" | "facebook" | "twitter" | "yahoo" | "apple";

export interface ProviderInfo {
  id: SocialProvider;
  label: string;
  /** Short mark shown before the label. */
  mark: string;
}

const PROVIDER_INFO: Record<SocialProvider, ProviderInfo> = {
  google: { id: "google", label: "Google", mark: "G" },
  github: { id: "github", label: "GitHub", mark: "GH" },
  microsoft: { id: "microsoft", label: "Microsoft", mark: "MS" },
  facebook: { id: "facebook", label: "Facebook", mark: "f" },
  twitter: { id: "twitter", label: "X", mark: "X" },
  yahoo: { id: "yahoo", label: "Yahoo", mark: "y!" },
  apple: { id: "apple", label: "Apple", mark: "A" },
};

/** Sign-in buttons shown in the account window, in this order. */
export const socialProviders: ProviderInfo[] = String(env.VITE_AUTH_PROVIDERS ?? "google,github")
  .split(",")
  .map((name) => name.trim().toLowerCase())
  .filter((name): name is SocialProvider => name in PROVIDER_INFO)
  .map((name) => PROVIDER_INFO[name]);

function providerFor(provider: SocialProvider) {
  switch (provider) {
    case "google": {
      const choice = new GoogleAuthProvider();
      choice.setCustomParameters({ prompt: "select_account" });
      return choice;
    }
    case "github":
      return new GithubAuthProvider();
    case "facebook":
      return new FacebookAuthProvider();
    case "twitter":
      return new TwitterAuthProvider();
    case "microsoft":
      return new OAuthProvider("microsoft.com");
    case "yahoo":
      return new OAuthProvider("yahoo.com");
    case "apple":
      return new OAuthProvider("apple.com");
  }
}

/** Sign in with a social account in a small pop-up window. */
export async function signInWithProvider(provider: SocialProvider): Promise<Member> {
  const service = needAuth();
  try {
    const result = await signInWithPopup(service, providerFor(provider));
    return memberOf(result.user);
  } catch (cause) {
    return fail(cause);
  }
}

export async function signOutMember(): Promise<void> {
  if (!auth) return;
  try {
    await signOut(auth);
  } catch {
    /* already signed out */
  }
}

/* ------------------------------------------------------------------ shelves */

export async function loadApprovedUploads(): Promise<UploadRow[]> {
  if (!db) return [];
  try {
    return await rowsOf(query(collection(db, SHELVES), where("approved", "==", true), limit(100)));
  } catch (cause) {
    return fail(cause);
  }
}

export async function loadMyUploads(ownerId: string): Promise<UploadRow[]> {
  if (!db || !ownerId) return [];
  try {
    return await rowsOf(query(collection(db, SHELVES), where("ownerId", "==", ownerId), limit(50)));
  } catch (cause) {
    return fail(cause);
  }
}

export async function loadPendingUploads(): Promise<UploadRow[]> {
  if (!db) return [];
  try {
    return await rowsOf(query(collection(db, SHELVES), where("approved", "==", false), limit(100)));
  } catch (cause) {
    return fail(cause);
  }
}

/** A signed-in person sends a list in. Only they and the site owner can read it. */
export async function publishUpload(member: Member, input: PublishInput): Promise<UploadRow> {
  const store = needDb();
  try {
    const data = {
      title: input.title,
      subtitle: input.subtitle,
      description: input.description,
      author: input.author,
      accent: input.accent,
      payload: input.payload,
      ownerId: member.id,
      approved: false,
      createdAt: Date.now(),
    };
    const ref = await addDoc(collection(store, SHELVES), data);
    return toUpload(ref.id, data);
  } catch (cause) {
    return fail(cause);
  }
}

/** The site owner lets an upload go public. */
export async function approveUpload(row: UploadRow): Promise<void> {
  const store = needDb();
  try {
    await updateDoc(doc(store, SHELVES, row.id), { approved: true });
  } catch (cause) {
    fail(cause);
  }
}

export async function deleteUpload(rowId: string): Promise<void> {
  const store = needDb();
  try {
    await deleteDoc(doc(store, SHELVES, rowId));
  } catch (cause) {
    fail(cause);
  }
}
