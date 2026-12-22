// Accounts and shared lists for the Community tab live in Firebase.
// The Firebase web config is public: the browser talks to Firebase with
// the signed-in person's own session, and Firestore rules guard each row.
import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  GithubAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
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
  documentId,
  getDoc,
  getFirestore,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  updateDoc,
  where,
  type DocumentData,
  type Firestore,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";
import { clip } from "./format";

const env = import.meta.env;
const config = {
  apiKey: String(env.VITE_FIREBASE_API_KEY ?? "").trim(),
  authDomain: String(env.VITE_FIREBASE_AUTH_DOMAIN ?? "").trim(),
  projectId: String(env.VITE_FIREBASE_PROJECT_ID ?? "").trim(),
  appId: String(env.VITE_FIREBASE_APP_ID ?? "").trim(),
};

/** Email of the site owner: only this account sees the moderation tools. */
export const adminEmail = String(env.VITE_ADMIN_EMAIL ?? "").trim().toLowerCase();

/** True when this build has a Firebase project to talk to. */
export const backendReady = !!(config.apiKey && config.projectId && config.appId);

const app: FirebaseApp | null = backendReady ? initializeApp(config) : null;
const auth: Auth | null = app ? getAuth(app) : null;
const db: Firestore | null = app ? getFirestore(app) : null;

const SHELVES = "shelves";
const SAVES = "saves";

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
  const email = clip((user.email ?? "").trim(), 254);
  return { id: user.uid, name: clip(user.displayName || email.split("@")[0] || "Collector", 60), email };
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
  if (code.includes("network-request-failed") || code.includes("unavailable") || code.includes("deadline-exceeded"))
    return typeof navigator !== "undefined" && navigator.onLine === false
      ? "You are offline. Connect to the internet and try again."
      : "Could not reach the server. Check your connection and try again.";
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
    return "Firebase did not allow that action. Check that the latest Firestore rules are published.";
  if (code.includes("failed-precondition"))
    return "Firebase needs an index for this list. Check the site's Firestore rules and indexes.";
  if (message.includes("not set up")) return message;
  const clean = message
    .replace(/^Firebase:\s*/, "")
    .replace(/\s*\([a-z]+\/[^)]+\)\.?$/, "")
    .trim();
  return clean || "Something went wrong. Try again.";
}

export function fail(cause: unknown): never {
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

/** True when the browser reports that it has no network connection. */
export function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Stop a write at once in airplane mode instead of leaving the form busy. */
export function needOnline(): void {
  if (isOffline()) {
    throw new Error("You are offline. Connect to the internet and try again.");
  }
}

/** Shared Firestore handle for the social pages, or null when not set up. */
export function socialStore(): Firestore | null {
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

/** Read every page of a query in steps of 500, so no fixed cap hides rows. */
export async function readAllPages(
  build: (cursor: QueryDocumentSnapshot<DocumentData> | null) => Query,
): Promise<QueryDocumentSnapshot<DocumentData>[]> {
  const out: QueryDocumentSnapshot<DocumentData>[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  for (let page = 0; page < 10000; page += 1) {
    const snap: QuerySnapshot<DocumentData> = await getDocs(build(cursor));
    out.push(...snap.docs);
    if (snap.size < 500) break;
    cursor = snap.docs[snap.size - 1] ?? null;
    if (!cursor) break;
  }
  return out;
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
    needOnline();
    const result = await signInWithEmailAndPassword(service, clip(email, 254), password);
    return memberOf(result.user);
  } catch (cause) {
    return fail(cause);
  }
}

export async function signUpMember(email: string, password: string, name: string): Promise<Member> {
  const service = needAuth();
  try {
    needOnline();
    const cleanName = clip(name.trim(), 60);
    const result = await createUserWithEmailAndPassword(service, clip(email, 254), password);
    if (cleanName) {
      try {
        await updateProfile(result.user, { displayName: cleanName });
      } catch {
        /* the account works without the display name */
      }
    }
    return memberOf(result.user);
  } catch (cause) {
    return fail(cause);
  }
}

export type SocialProvider = "google" | "github";

/** Sign in with a Google or GitHub account in a small pop-up window. */
export async function signInWithProvider(provider: SocialProvider): Promise<{ member: Member; created: boolean }> {
  const service = needAuth();
  try {
    needOnline();
    const choice = provider === "google" ? new GoogleAuthProvider() : new GithubAuthProvider();
    if (provider === "google") {
      choice.setCustomParameters({ prompt: "select_account" });
    }
    const result = await signInWithPopup(service, choice);
    return { member: memberOf(result.user), created: getAdditionalUserInfo(result)?.isNewUser === true };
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

/** Keep a small account directory record so moderators can see every account. */
export async function recordMemberActivity(member: Member): Promise<void> {
  if (!db || isOffline()) return;
  try {
    const ref = doc(db, "users", member.id);
    const now = Date.now();
    const name = clip(member.name, 60);
    const email = clip(member.email, 254);
    try {
      await updateDoc(ref, { name, email, lastSeen: now });
    } catch {
      try {
        await setDoc(ref, { name, email, createdAt: now, lastSeen: now });
      } catch {
        // Another tab may have created the record at the same time.
        await updateDoc(ref, { name, email, lastSeen: now });
      }
    }
  } catch {
    /* the directory is optional; account features still work without it */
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

/** Every upload, pending and live. Only the moderator can read this list. */
export async function loadAllUploads(): Promise<UploadRow[]> {
  if (!db) return [];
  try {
    const store = db;
    const docs = await readAllPages((cursor) =>
      cursor
        ? query(collection(store, SHELVES), orderBy(documentId()), startAfter(cursor), limit(500))
        : query(collection(store, SHELVES), orderBy(documentId()), limit(500)),
    );
    const rows = docs.map((item) => toUpload(item.id, item.data() as Record<string, unknown>));
    rows.sort((a, b) => (b.createdAt ? Date.parse(b.createdAt) : 0) - (a.createdAt ? Date.parse(a.createdAt) : 0));
    return rows;
  } catch (cause) {
    return fail(cause);
  }
}

/** A signed-in person sends a list in. Only they and the site owner can read it. */
export async function publishUpload(member: Member, input: PublishInput): Promise<UploadRow> {
  const store = needDb();
  try {
    needOnline();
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

/** The moderator approves or hides an upload. */
export async function setUploadApproved(rowId: string, approved: boolean): Promise<void> {
  const store = needDb();
  try {
    needOnline();
    await updateDoc(doc(store, SHELVES, rowId), { approved });
  } catch (cause) {
    fail(cause);
  }
}

/** The moderator lets an upload go public. */
export async function approveUpload(row: UploadRow): Promise<void> {
  await setUploadApproved(row.id, true);
}

export async function deleteUpload(rowId: string): Promise<void> {
  const store = needDb();
  try {
    needOnline();
    await deleteDoc(doc(store, SHELVES, rowId));
  } catch (cause) {
    fail(cause);
  }
}

/* -------------------------------------------------------------------- saves */

export interface CloudSave {
  data: string;
  updatedAt: number;
}

/** The collection saved under this account, or null when it has none yet. */
export async function loadCloudSave(uid: string): Promise<CloudSave | null> {
  const store = needDb();
  try {
    const snap = await getDoc(doc(store, SAVES, uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    return { data: String(raw.payload ?? ""), updatedAt: Number(raw.updatedAt ?? 0) || 0 };
  } catch (cause) {
    return fail(cause);
  }
}

/** Save the collection text under this account. */
export async function writeCloudSave(uid: string, data: string, updatedAt: number): Promise<void> {
  const store = needDb();
  try {
    needOnline();
    await setDoc(doc(store, SAVES, uid), { payload: data, updatedAt });
  } catch (cause) {
    fail(cause);
  }
}
