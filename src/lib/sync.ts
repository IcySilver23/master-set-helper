// Cloud save sync: keeps one saved collection under each signed-in account.
// The browser stays the first copy; the account copy lets other devices load it.
import { useCallback, useEffect, useRef, useState } from "react";
import { loadCloudSave, writeCloudSave, type Member } from "./backend";
import { planSync } from "./cloudPlan";
import type { Store } from "./types";

export type SyncStatus = "off" | "syncing" | "synced" | "error";

export interface SyncState {
  status: SyncStatus;
  message: string | null;
  /** Member id whose first cloud check is done. Empty while the check runs. */
  checked: string;
}

/** The largest store text the Firestore rules let a save hold. */
export const MAX_CLOUD_SAVE_CHARS = 900000;

export interface CloudSyncOptions {
  member: Member | null;
  getStore: () => Store;
  getStamp: () => number;
  setStamp: (stamp: number) => void;
  applyRemote: (store: Store) => void;
}

export interface CloudSync extends SyncState {
  queueUpload: (store: Store, stamp: number) => void;
}

export function useCloudSync(options: CloudSyncOptions): CloudSync {
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const [state, setState] = useState<SyncState>({ status: "off", message: null, checked: "" });
  const [attempt, setAttempt] = useState(0);
  const uidRef = useRef<string | null>(null);
  const syncedRef = useRef<string | null>(null);
  const pendingRef = useRef<{ uid: string; store: Store; stamp: number } | null>(null);
  const timerRef = useRef<number | null>(null);
  const flushingRef = useRef(false);

  const flush = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    try {
      while (pendingRef.current) {
        const job = pendingRef.current;
        pendingRef.current = null;
        if (uidRef.current !== job.uid) continue;
        const payload = JSON.stringify(job.store);
        // Rules count UTF-16 code units, where emoji use two. The UTF-8 byte
        // size is a stricter guard so emoji-heavy saves fail before the rules do.
        const size = new TextEncoder().encode(payload).length;
        if (size > MAX_CLOUD_SAVE_CHARS) {
          throw new Error(
            "Your collection is too large to sync. Export a backup in Settings, then remove some notes or lists.",
          );
        }
        await writeCloudSave(job.uid, payload, job.stamp);
      }
      if (uidRef.current) setState({ status: "synced", message: null, checked: uidRef.current });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      setState({ status: "error", message, checked: uidRef.current ?? "" });
    } finally {
      flushingRef.current = false;
    }
  }, []);

  const queueUpload = useCallback(
    (store: Store, stamp: number) => {
      const uid = uidRef.current;
      if (!uid) return;
      if (syncedRef.current !== uid) {
        // The first sync did not finish (for example the rules are not live yet).
        // Try it again so local edits are not left behind.
        if (timerRef.current) window.clearTimeout(timerRef.current);
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          setAttempt((value) => value + 1);
        }, 700);
        return;
      }
      pendingRef.current = { uid, store, stamp };
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void flush();
      }, 700);
    },
    [flush],
  );

  const memberId = options.member?.id ?? "";

  // Pick up a newer save from another device when this tab comes back.
  const refreshFromCloud = useCallback(async () => {
    const uid = uidRef.current;
    if (!uid || syncedRef.current !== uid || pendingRef.current || flushingRef.current) return;
    try {
      const cloud = await loadCloudSave(uid);
      if (!cloud || !cloud.data || uidRef.current !== uid) return;
      const current = optionsRef.current;
      const localStamp = current.getStamp();
      if ((cloud.updatedAt || 0) <= localStamp) return;
      const local = current.getStore();
      const plan = planSync(local, localStamp, cloud);
      current.setStamp(plan.stamp);
      if (plan.store !== local) current.applyRemote(plan.store);
      setState({ status: "synced", message: null, checked: uid });
    } catch {
      /* keep the local copy when the refresh cannot reach the server */
    }
  }, []);

  useEffect(() => {
    if (!memberId) return;
    const refresh = () => {
      if (document.visibilityState !== "hidden") void refreshFromCloud();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [memberId, refreshFromCloud]);

  useEffect(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = null;
    if (!memberId) {
      uidRef.current = null;
      syncedRef.current = null;
      setState({ status: "off", message: null, checked: "" });
      return;
    }
    const uid = memberId;
    uidRef.current = uid;
    syncedRef.current = null;
    let alive = true;
    setState({ status: "syncing", message: null, checked: "" });
    void (async () => {
      try {
        const cloud = await loadCloudSave(uid);
        if (!alive || uidRef.current !== uid) return;
        const current = optionsRef.current;
        const local = current.getStore();
        const localStamp = current.getStamp();
        const plan = planSync(local, localStamp, cloud);
        current.setStamp(plan.stamp);
        if (plan.store !== local) current.applyRemote(plan.store);
        syncedRef.current = uid;
        if (plan.upload) {
          pendingRef.current = { uid, store: plan.store, stamp: plan.stamp };
          await flush();
        } else if (alive) {
          setState({ status: "synced", message: null, checked: uid });
        }
      } catch (cause) {
        if (alive) {
          const message = cause instanceof Error ? cause.message : String(cause);
          setState({ status: "error", message, checked: uid });
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, [memberId, attempt, flush]);

  // After a failed sync, try again when the page is focused or the network returns.
  useEffect(() => {
    if (!memberId || state.status !== "error") return;
    const retry = () => setAttempt((value) => value + 1);
    window.addEventListener("focus", retry);
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("focus", retry);
      window.removeEventListener("online", retry);
    };
  }, [memberId, state.status]);

  return { ...state, queueUpload };
}
