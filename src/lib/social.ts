// Social data in Firestore: profiles, posts, comments and follows.
// Access is guarded by the rules in firestore.rules.
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { fail, needOnline, readAllPages, socialStore } from "./backend";
import { clip } from "./format";

const PROFILES = "profiles";
const POSTS = "posts";
const FOLLOWS = "follows";

export interface ProfileShowcaseCard {
  key: string;
  owned: number;
  total: number;
}

export interface ProfileShowcase {
  title: string;
  owned: number;
  total: number;
  pct: number;
  accent: string;
  /** Cards of the showcase with owned and total printing counts. */
  cards: ProfileShowcaseCard[];
  /** All card rows in the showcase before the share limit. Null for old showcases with no card details. */
  cardTotal: number | null;
}

export interface Profile {
  uid: string;
  displayName: string;
  bio: string;
  /** Small JPEG data URL for the profile picture, or "". */
  avatar: string;
  /** Small JPEG data URL for the banner, or "". */
  banner: string;
  /** Card keys of the favorite cards shelf. */
  favorites: string[];
  showcase: ProfileShowcase[];
  updatedAt: number;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  likedBy: string[];
  createdAt: number;
}

export interface Comment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  text: string;
  createdAt: number;
}

export interface FollowState {
  following: string[];
  followingCount: number;
  followerCount: number;
}

function db(): Firestore {
  const store = socialStore();
  if (!store) throw new Error("Accounts are not set up on this site yet.");
  return store;
}

function num(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

function toProfile(uid: string, raw: Record<string, unknown>): Profile {
  const showcase = Array.isArray(raw.showcase)
    ? (raw.showcase as Record<string, unknown>[]).map((item) => {
        const cards = Array.isArray(item?.cards)
          ? (item.cards as Record<string, unknown>[])
              .map((card) => ({ key: str(card?.key), owned: num(card?.owned), total: num(card?.total) }))
              .filter((card) => !!card.key)
          : [];
        const rawTotal = item?.cardTotal;
        return {
          title: str(item?.title),
          owned: num(item?.owned),
          total: num(item?.total),
          pct: num(item?.pct),
          accent: str(item?.accent) || "violet",
          cards,
          cardTotal:
            typeof rawTotal === "number" ? Math.max(Math.floor(rawTotal), cards.length) : cards.length ? cards.length : null,
        };
      })
    : [];
  return {
    uid,
    displayName: str(raw.displayName),
    bio: str(raw.bio),
    avatar: str(raw.avatar),
    banner: str(raw.banner),
    favorites: strings(raw.favorites),
    showcase,
    updatedAt: num(raw.updatedAt),
  };
}

/* ----------------------------------------------------------------- profiles */

export async function loadProfile(uid: string): Promise<Profile | null> {
  try {
    const snap = await getDoc(doc(db(), PROFILES, uid));
    if (!snap.exists()) return null;
    return toProfile(uid, snap.data() as Record<string, unknown>);
  } catch (cause) {
    return fail(cause);
  }
}

export async function loadProfiles(): Promise<Record<string, Profile>> {
  if (!socialStore()) return {};
  try {
    const snap = await getDocs(query(collection(db(), PROFILES), limit(200)));
    const out: Record<string, Profile> = {};
    for (const item of snap.docs) out[item.id] = toProfile(item.id, item.data() as Record<string, unknown>);
    return out;
  } catch (cause) {
    return fail(cause);
  }
}

/** Write the whole profile document. Only the owner can do this (see rules). */
export async function saveProfile(uid: string, profile: Profile): Promise<void> {
  try {
    needOnline();
    await setDoc(doc(db(), PROFILES, uid), {
      displayName: clip(profile.displayName, 60),
      bio: clip(profile.bio, 500),
      avatar: profile.avatar,
      banner: profile.banner,
      favorites: profile.favorites,
      // Old showcases with no card details keep their stored shape until data is available.
      showcase: profile.showcase.map((entry) => ({
        title: entry.title,
        owned: entry.owned,
        total: entry.total,
        pct: entry.pct,
        accent: entry.accent,
        ...(entry.cardTotal !== null ? { cards: entry.cards, cardTotal: entry.cardTotal } : {}),
      })),
      updatedAt: profile.updatedAt,
    });
  } catch (cause) {
    fail(cause);
  }
}

/* -------------------------------------------------------------------- posts */

function toPost(id: string, raw: Record<string, unknown>): Post {
  return {
    id,
    authorId: str(raw.authorId),
    authorName: str(raw.authorName),
    authorAvatar: str(raw.authorAvatar),
    text: str(raw.text),
    likedBy: strings(raw.likedBy),
    createdAt: num(raw.createdAt),
  };
}

export async function loadPosts(max = 100): Promise<Post[]> {
  if (!socialStore()) return [];
  try {
    const snap = await getDocs(query(collection(db(), POSTS), limit(max)));
    return snap.docs
      .map((item) => toPost(item.id, item.data() as Record<string, unknown>))
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch (cause) {
    return fail(cause);
  }
}

/** Every post, newest first, for moderation. */
export async function loadAllPosts(): Promise<Post[]> {
  if (!socialStore()) return [];
  try {
    const store = db();
    const docs = await readAllPages((cursor) =>
      cursor
        ? query(collection(store, POSTS), orderBy("createdAt", "desc"), startAfter(cursor), limit(500))
        : query(collection(store, POSTS), orderBy("createdAt", "desc"), limit(500)),
    );
    return docs.map((item) => toPost(item.id, item.data() as Record<string, unknown>));
  } catch (cause) {
    return fail(cause);
  }
}

export async function createPost(
  authorId: string,
  authorName: string,
  authorAvatar: string,
  text: string,
): Promise<void> {
  try {
    needOnline();
    await addDoc(collection(db(), POSTS), {
      authorId,
      authorName: clip(authorName, 60),
      authorAvatar,
      text: clip(text, 1000),
      likedBy: [],
      createdAt: Date.now(),
    });
  } catch (cause) {
    fail(cause);
  }
}

export async function deletePost(postId: string): Promise<void> {
  try {
    needOnline();
    const store = db();
    // Remove the post's comments first, in batches of 500 until none remain.
    // The rules let the post author delete comments on their own post while
    // the post still exists.
    for (;;) {
      const snap = await getDocs(query(collection(store, POSTS, postId, "comments"), limit(500)));
      if (snap.empty) break;
      const batch = writeBatch(store);
      for (const item of snap.docs) batch.delete(item.ref);
      await batch.commit();
      if (snap.size < 500) break;
    }
    await deleteDoc(doc(store, POSTS, postId));
  } catch (cause) {
    fail(cause);
  }
}

export async function togglePostLike(post: Post, uid: string): Promise<void> {
  try {
    needOnline();
    await updateDoc(doc(db(), POSTS, post.id), {
      likedBy: post.likedBy.includes(uid) ? arrayRemove(uid) : arrayUnion(uid),
    });
  } catch (cause) {
    fail(cause);
  }
}

/* ----------------------------------------------------------------- comments */

export async function loadComments(postId: string, max = 100): Promise<Comment[]> {
  try {
    const snap = await getDocs(query(collection(db(), POSTS, postId, "comments"), limit(max)));
    return snap.docs
      .map((item) => {
        const raw = item.data() as Record<string, unknown>;
        return {
          id: item.id,
          postId,
          authorId: str(raw.authorId),
          authorName: str(raw.authorName),
          authorAvatar: str(raw.authorAvatar),
          text: str(raw.text),
          createdAt: num(raw.createdAt),
        };
      })
      .sort((a, b) => a.createdAt - b.createdAt);
  } catch (cause) {
    return fail(cause);
  }
}

function toComment(postId: string, id: string, raw: Record<string, unknown>): Comment {
  return {
    id,
    postId,
    authorId: str(raw.authorId),
    authorName: str(raw.authorName),
    authorAvatar: str(raw.authorAvatar),
    text: str(raw.text),
    createdAt: num(raw.createdAt),
  };
}

/** Every comment on a post, newest first, for moderation. */
export async function loadAllComments(postId: string): Promise<Comment[]> {
  if (!socialStore()) return [];
  try {
    const store = db();
    const docs = await readAllPages((cursor) =>
      cursor
        ? query(collection(store, POSTS, postId, "comments"), orderBy("createdAt", "desc"), startAfter(cursor), limit(500))
        : query(collection(store, POSTS, postId, "comments"), orderBy("createdAt", "desc"), limit(500)),
    );
    return docs.map((item) => toComment(postId, item.id, item.data() as Record<string, unknown>));
  } catch (cause) {
    return fail(cause);
  }
}

export async function addComment(
  postId: string,
  authorId: string,
  authorName: string,
  authorAvatar: string,
  text: string,
): Promise<void> {
  try {
    needOnline();
    await addDoc(collection(db(), POSTS, postId, "comments"), {
      authorId,
      authorName: clip(authorName, 60),
      authorAvatar,
      text: clip(text, 600),
      createdAt: Date.now(),
    });
  } catch (cause) {
    fail(cause);
  }
}

export async function deleteComment(postId: string, commentId: string): Promise<void> {
  try {
    needOnline();
    await deleteDoc(doc(db(), POSTS, postId, "comments", commentId));
  } catch (cause) {
    fail(cause);
  }
}

/* ------------------------------------------------------------------ follows */

export async function loadFollowState(uid: string): Promise<FollowState> {
  if (!socialStore() || !uid) return { following: [], followingCount: 0, followerCount: 0 };
  try {
    const store = db();
    const outSnap = await getDocs(query(collection(store, FOLLOWS), where("followerId", "==", uid), limit(300)));
    const inCount = await getCountFromServer(query(collection(store, FOLLOWS), where("followingId", "==", uid)));
    return {
      following: outSnap.docs.map((item) => str((item.data() as Record<string, unknown>).followingId)),
      followingCount: outSnap.size,
      followerCount: inCount.data().count,
    };
  } catch (cause) {
    return fail(cause);
  }
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db(), FOLLOWS, `${followerId}_${followingId}`));
    return snap.exists();
  } catch (cause) {
    return fail(cause);
  }
}

export async function toggleFollow(followerId: string, followingId: string): Promise<boolean> {
  try {
    needOnline();
    const ref = doc(db(), FOLLOWS, `${followerId}_${followingId}`);
    const current = await getDoc(ref);
    if (current.exists()) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, { followerId, followingId, createdAt: Date.now() });
    return true;
  } catch (cause) {
    return fail(cause);
  }
}
