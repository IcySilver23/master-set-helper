// Chooses between the browser copy and the account copy when sync starts.
import { hasStoreData, importStore, mergeStores } from "./collection";
import type { CloudSave } from "./backend";
import type { Store } from "./types";

export interface SyncPlan {
  store: Store;
  upload: boolean;
  stamp: number;
}

/** Decide which copy wins when the app starts with a signed-in account. */
export function planSync(local: Store, localStamp: number, cloud: CloudSave | null): SyncPlan {
  const now = Date.now();
  const localHas = hasStoreData(local);
  const uploadLocal = (): SyncPlan => ({ store: local, upload: true, stamp: Math.max(now, localStamp + 1) });
  if (!cloud || !cloud.data) {
    // A fresh browser with only the starter layout has nothing worth saving yet.
    if (!localHas) return { store: local, upload: false, stamp: localStamp };
    return uploadLocal();
  }
  let cloudStore: Store;
  try {
    cloudStore = importStore(cloud.data);
  } catch {
    return uploadLocal();
  }
  const cloudStamp = cloud.updatedAt || 0;
  const cloudHas = hasStoreData(cloudStore);
  if (JSON.stringify(local) === JSON.stringify(cloudStore)) {
    return { store: local, upload: false, stamp: Math.max(localStamp, cloudStamp) };
  }
  if (cloudStamp > localStamp) {
    // Data saved in this browser before it ever synced is merged, not lost.
    if (localHas && cloudHas && localStamp === 0) {
      const merged = mergeStores(cloudStore, local);
      return { store: merged, upload: true, stamp: Math.max(now, cloudStamp + 1) };
    }
    // A cloud copy with only the starter layout must not wipe real local data.
    if (localHas && !cloudHas) return uploadLocal();
    return { store: cloudStore, upload: false, stamp: cloudStamp };
  }
  if (!localHas && localStamp === 0) {
    return { store: cloudStore, upload: false, stamp: cloudStamp };
  }
  if (localHas && cloudHas && localStamp === 0 && cloudStamp === 0) {
    const merged = mergeStores(cloudStore, local);
    return { store: merged, upload: true, stamp: now };
  }
  return uploadLocal();
}
