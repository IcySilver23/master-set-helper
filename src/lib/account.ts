import { useCallback, useEffect, useMemo, useState } from "react";
import {
  adminEmail,
  backendReady,
  currentMember,
  loadApprovedUploads,
  loadMyUploads,
  loadPendingUploads,
  signInMember,
  signInWithProvider,
  signOutMember,
  signUpMember,
  socialProviders,
  type Member,
  type ProviderInfo,
  type SocialProvider,
  type UploadRow,
} from "./backend";
import { shelfFromUpload, type CommunitySet } from "./community";

export interface AccountState {
  /** True when this build has a Firebase project. */
  ready: boolean;
  user: Member | null;
  /** The site owner, who approves uploads. */
  moderator: boolean;
  busy: boolean;
  error: string | null;
  /** Social sign-in buttons to show. */
  providers: ProviderInfo[];
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, name: string) => Promise<boolean>;
  signInWith: (provider: SocialProvider) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearError: () => void;
}

export interface ShelvesState {
  /** Shelves from approved uploads, for everyone. */
  approved: CommunitySet[];
  /** The signed-in person's own uploads, waiting or live. */
  mine: UploadRow[];
  /** Uploads that wait for approval (moderators only). */
  pending: UploadRow[];
  /** Every upload shelf this visitor may preview. */
  all: CommunitySet[];
  loading: boolean;
  reload: () => void;
}

function explain(cause: unknown): string {
  const message = cause instanceof Error ? cause.message : String(cause ?? "");
  const lower = message.toLowerCase();
  if (lower.includes("invalid credentials") || lower.includes("unauthorized")) return "That email and password do not match.";
  if (lower.includes("already exists")) return "An account with that email already exists. Sign in instead.";
  if (lower.includes("not verified")) return "Check your email for a verification link, then sign in.";
  if (lower.includes("password") && (lower.includes("8") || lower.includes("long") || lower.includes("short")))
    return "Use a password of at least 8 characters.";
  if (lower.includes("invalid email")) return "Type a valid email address.";
  if (lower.includes("failed to fetch") || lower.includes("network") || lower.includes("load failed"))
    return "Could not reach the account server. Check your connection and try again.";
  return message || "Something went wrong. Try again.";
}

export function useAccount(): AccountState {
  const [user, setUser] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!backendReady) return;
    let alive = true;
    currentMember()
      .then((member) => {
        if (alive) setUser(member);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setBusy(true);
    setError(null);
    try {
      setUser(await signInMember(email.trim(), password));
      return true;
    } catch (cause) {
      setError(explain(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const signInWith = useCallback(async (provider: SocialProvider) => {
    setBusy(true);
    setError(null);
    try {
      setUser(await signInWithProvider(provider));
      return true;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      if (message === "cancelled-popup" || /popup-closed|cancelled-popup/i.test(message)) return false;
      setError(explain(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    setBusy(true);
    setError(null);
    try {
      setUser(await signUpMember(email.trim(), password, name.trim()));
      return true;
    } catch (cause) {
      setError(explain(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setBusy(true);
    await signOutMember();
    setUser(null);
    setError(null);
    setBusy(false);
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const moderator = !!user && !!adminEmail && user.email.toLowerCase() === adminEmail;

  return useMemo(
    () => ({ ready: backendReady, user, moderator, busy, error, providers: socialProviders, signIn, signUp, signInWith, signOut, clearError }),
    [user, moderator, busy, error, signIn, signUp, signInWith, signOut, clearError],
  );
}

export function useShelves(member: Member | null, moderator: boolean): ShelvesState {
  const [approvedRows, setApprovedRows] = useState<UploadRow[]>([]);
  const [mine, setMine] = useState<UploadRow[]>([]);
  const [pending, setPending] = useState<UploadRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);
  const memberId = member?.id ?? "";

  useEffect(() => {
    if (!backendReady) return;
    let alive = true;
    setLoading(true);
    void (async () => {
      try {
        const rows = await loadApprovedUploads();
        if (alive) setApprovedRows(rows);
      } catch {
        /* no connection: the built-in shelves still show */
      }
      try {
        const rows = memberId ? await loadMyUploads(memberId) : [];
        if (alive) setMine(rows);
      } catch {
        if (alive) setMine([]);
      }
      try {
        const rows = moderator ? await loadPendingUploads() : [];
        if (alive) setPending(rows);
      } catch {
        if (alive) setPending([]);
      }
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [memberId, moderator, tick]);

  const approved = useMemo(
    () => approvedRows.map(shelfFromUpload).filter((entry): entry is CommunitySet => !!entry),
    [approvedRows],
  );

  const all = useMemo(() => {
    const seen = new Set<string>();
    const list: CommunitySet[] = [];
    for (const row of [...approvedRows, ...mine, ...pending]) {
      const shelf = shelfFromUpload(row);
      if (shelf && !seen.has(shelf.id)) {
        seen.add(shelf.id);
        list.push(shelf);
      }
    }
    return list;
  }, [approvedRows, mine, pending]);

  return { approved, mine, pending, all, loading, reload };
}
