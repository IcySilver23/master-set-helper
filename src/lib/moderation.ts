// Moderation data for the site owner: account directory, bans, posts, comments
// and uploads. Firestore rules allow these reads and writes only to the moderator,
// and keep the ban list in force for every public write.
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  startAfter,
} from "firebase/firestore";
import { fail, loadAllUploads, needOnline, readAllPages, socialStore, type UploadRow } from "./backend";
import { deleteComment, deletePost, loadAllComments, loadAllPosts, type Comment, type Post } from "./social";

const USERS = "users";
const BANS = "bans";
const PROFILES = "profiles";

export interface BanInfo {
  uid: string;
  reason: string;
  bannedAt: number;
}

export interface ModerationAccount {
  uid: string;
  name: string;
  email: string;
  avatar: string;
  bio: string;
  hasProfile: boolean;
  createdAt: number;
  lastSeen: number;
  posts: number;
  comments: number;
  uploads: number;
  ban: BanInfo | null;
}

export interface ModerationData {
  accounts: ModerationAccount[];
  posts: Post[];
  comments: Comment[];
  uploads: UploadRow[];
  bans: BanInfo[];
}

interface DirectoryRow {
  name: string;
  email: string;
  createdAt: number;
  lastSeen: number;
}

interface ProfileRow {
  displayName: string;
  bio: string;
  avatar: string;
}

function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function num(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function toBan(uid: string, raw: Record<string, unknown>): BanInfo {
  return { uid, reason: str(raw.reason), bannedAt: num(raw.bannedAt) };
}

/** Follow the signed-in person's own ban, so the site updates as soon as it changes. */
export function watchMyBan(uid: string, onChange: (ban: BanInfo | null) => void): () => void {
  const store = socialStore();
  if (!store || !uid) {
    onChange(null);
    return () => undefined;
  }
  return onSnapshot(
    doc(store, BANS, uid),
    (snap) => {
      onChange(snap.exists() ? toBan(uid, snap.data() as Record<string, unknown>) : null);
    },
    () => onChange(null),
  );
}

/** Ban or update the ban note for an account. Only the moderator can do this. */
export async function banAccount(uid: string, reason: string): Promise<void> {
  const store = socialStore();
  if (!store) throw new Error("Accounts are not set up on this site yet.");
  try {
    needOnline();
    await setDoc(doc(store, BANS, uid), {
      reason: reason.trim().slice(0, 300),
      bannedAt: Date.now(),
    });
  } catch (cause) {
    fail(cause);
  }
}

/** Remove a ban so the account can post and comment again. */
export async function unbanAccount(uid: string): Promise<void> {
  const store = socialStore();
  if (!store) throw new Error("Accounts are not set up on this site yet.");
  try {
    needOnline();
    await deleteDoc(doc(store, BANS, uid));
  } catch (cause) {
    fail(cause);
  }
}

/** Read accounts, bans, posts, comments and uploads for the moderation page. */
export async function loadModerationData(): Promise<ModerationData> {
  const store = socialStore();
  if (!store) throw new Error("Accounts are not set up on this site yet.");
  try {
    const allOf = (name: string) =>
      readAllPages((cursor) =>
        cursor
          ? query(collection(store, name), orderBy(documentId()), startAfter(cursor), limit(500))
          : query(collection(store, name), orderBy(documentId()), limit(500)),
      );
    const [userDocs, profileDocs, banDocs, posts, uploads] = await Promise.all([
      allOf(USERS),
      allOf(PROFILES),
      allOf(BANS),
      loadAllPosts(),
      loadAllUploads(),
    ]);

    const nested = await Promise.all(posts.map((post) => loadAllComments(post.id)));
    const comments = nested.flat().sort((a, b) => b.createdAt - a.createdAt);

    const directory = new Map<string, DirectoryRow>();
    for (const item of userDocs) {
      const raw = item.data() as Record<string, unknown>;
      directory.set(item.id, {
        name: str(raw.name),
        email: str(raw.email),
        createdAt: num(raw.createdAt),
        lastSeen: num(raw.lastSeen),
      });
    }

    const profileRows = new Map<string, ProfileRow>();
    for (const item of profileDocs) {
      const raw = item.data() as Record<string, unknown>;
      profileRows.set(item.id, {
        displayName: str(raw.displayName),
        bio: str(raw.bio),
        avatar: str(raw.avatar),
      });
    }

    const bans = banDocs.map((item) => toBan(item.id, item.data() as Record<string, unknown>));
    const banByUid = new Map(bans.map((ban) => [ban.uid, ban]));

    const accounts = new Map<string, ModerationAccount>();
    const ensure = (uid: string, fallbackName = ""): ModerationAccount => {
      let account = accounts.get(uid);
      if (!account) {
        const info = directory.get(uid);
        const profile = profileRows.get(uid);
        account = {
          uid,
          name: profile?.displayName || info?.name || fallbackName || "Collector",
          email: info?.email ?? "",
          avatar: profile?.avatar ?? "",
          bio: profile?.bio ?? "",
          hasProfile: !!profile,
          createdAt: info?.createdAt || 0,
          lastSeen: info?.lastSeen || 0,
          posts: 0,
          comments: 0,
          uploads: 0,
          ban: banByUid.get(uid) ?? null,
        };
        accounts.set(uid, account);
      }
      return account;
    };

    for (const uid of directory.keys()) ensure(uid);
    for (const uid of profileRows.keys()) ensure(uid);
    for (const uid of banByUid.keys()) ensure(uid);
    for (const post of posts) ensure(post.authorId, post.authorName).posts += 1;
    for (const comment of comments) ensure(comment.authorId, comment.authorName).comments += 1;
    for (const upload of uploads) ensure(upload.ownerId, upload.author).uploads += 1;

    const list = [...accounts.values()].sort((a, b) => {
      if (!!b.ban !== !!a.ban) return b.ban ? 1 : -1;
      return b.lastSeen - a.lastSeen || a.name.localeCompare(b.name);
    });

    return { accounts: list, posts, comments, uploads, bans };
  } catch (cause) {
    return fail(cause);
  }
}

/** Remove every post and comment written by an account. Other people's comments
 * on that account's posts go with the post. */
export async function removeAccountContent(uid: string, posts: Post[], comments: Comment[]): Promise<void> {
  try {
    const ownPosts = posts.filter((post) => post.authorId === uid);
    const removedPostIds = new Set(ownPosts.map((post) => post.id));
    for (const post of ownPosts) {
      await deletePost(post.id);
    }
    for (const comment of comments) {
      if (comment.authorId === uid && !removedPostIds.has(comment.postId)) {
        await deleteComment(comment.postId, comment.id);
      }
    }
  } catch (cause) {
    fail(cause);
  }
}
