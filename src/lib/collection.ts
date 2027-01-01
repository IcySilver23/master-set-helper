import type { Catalog, ListConfig, ListKind, MasterList, ResolvedCard, Settings, Store } from "./types";

export const STORE_KEY = "master-set-helper/store/v1";
const KEY = STORE_KEY;

const STARTER_SETS: { setId: string; title: string; accent: string }[] = [
  { setId: "sv3pt5", title: "151", accent: "violet" },
  { setId: "sv8", title: "Surging Sparks", accent: "ember" },
  { setId: "swsh7", title: "Evolving Skies", accent: "tide" },
];

export const DEFAULT_SETTINGS: Settings = {
  accent: "violet",
  cardSize: "m",
  hideImages: false,
  compact: false,
};

export function defaultConfig(kind: ListKind, accent = "violet"): ListConfig {
  return {
    variants: { normal: true, holofoil: true, reverse: true, firstEdition: true },
    layout: "grid",
    // Custom sets keep the order their cards were picked or arranged in.
    sort: kind === "custom" ? "manual" : "number",
    accent,
    promos: false,
    classic: false,
    split: false,
    // Species and Trainer master sets include art cameos unless switched off.
    cameo: kind === "species" || kind === "trainer",
  };
}

export function makeId(prefix = "list"): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Make a new empty custom set in My order. */
export function createCustomList(title: string, note = "", accent = "bloom"): MasterList {
  const detail = note.trim();
  return {
    id: makeId("custom"),
    kind: "custom",
    title: title.trim(),
    subtitle: detail || "A custom set",
    description: detail || undefined,
    keys: [],
    exclude: [],
    config: defaultConfig("custom", accent),
    createdAt: Date.now(),
  };
}

export function createStore(catalog?: Catalog): Store {
  const now = Date.now();
  const lists: MasterList[] = [];
  STARTER_SETS.forEach((item, i) => {
    const set = catalog?.sets.find((entry) => entry.id === item.setId);
    if (catalog && !set) return;
    lists.push({
      id: makeId("set"),
      kind: "set",
      title: set ? set.name : item.title,
      subtitle: set ? `${set.series} · ${set.total} cards` : undefined,
      setId: item.setId,
      exclude: [],
      config: defaultConfig("set", item.accent),
      createdAt: now - i,
    });
  });
  return {
    version: 6,
    settings: { ...DEFAULT_SETTINGS },
    collection: {},
    wants: {},
    notes: {},
    overrides: {},
    lists,
  };
}

function migrate(raw: Partial<Store>): Store {
  // Version 1 Trainer lists always held art cameos. Species lists start with
  // them on from version 3. Keep both on when an old store loads, then let the
  // list settings switch them off.
  const version = raw.version ?? 1;
  const legacyTrainer = version < 2;
  const legacySpecies = version < 3;
  return {
    // Version 6 is set after the printing list migration, once the catalog is loaded.
    version: version >= 6 ? 6 : version >= 5 ? 5 : version >= 4 ? 4 : 3,
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings ?? {}) },
    collection: raw.collection ?? {},
    wants: raw.wants ?? {},
    notes: raw.notes ?? {},
    overrides: raw.overrides ?? {},
    lists: (raw.lists ?? []).map((list) => {
      const base = defaultConfig(list.kind);
      const config = {
        ...base,
        ...(list.config ?? {}),
        variants: { ...base.variants, ...(list.config?.variants ?? {}) },
      };
      let subtitle = list.subtitle;
      if (legacyTrainer && list.kind === "trainer") {
        config.cameo = true;
        if (subtitle === "Every card for this character: Trainer cards, named cards and art cards") {
          subtitle = "Trainer cards, named cards and optional art cameos";
        }
      }
      if (legacySpecies && list.kind === "species") config.cameo = true;
      if (list.kind === "custom" && subtitle === "A custom master set") subtitle = "A custom set";
      return { ...list, subtitle, exclude: list.exclude ?? [], config };
    }),
  };
}

export function parseStore(raw: string | null): Store | null {
  if (!raw) return null;
  try {
    return migrate(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = parseStore(raw);
      if (parsed) return parsed;
    }
  } catch {
    /* a broken or blocked store falls back to the starter layout */
  }
  return createStore();
}

export function saveStore(store: Store): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* storage may be full or blocked; the session still works */
  }
}

/* --------------------------------------------------------------- ownership */

export function owned(store: Store, key: string, variant: string): number {
  return store.collection[key]?.[variant] ?? 0;
}

export function toggleOwned(store: Store, key: string, variant: string): Store {
  const card = { ...(store.collection[key] ?? {}) };
  if ((card[variant] ?? 0) > 0) delete card[variant];
  else card[variant] = 1;
  const collection = { ...store.collection, [key]: card };
  if (!Object.keys(card).length) delete collection[key];
  const wants = { ...store.wants };
  if (wants[key] && (card[variant] ?? 0) > 0) {
    const next = (wants[key] ?? []).filter((entry) => entry !== variant);
    if (next.length) wants[key] = next;
    else delete wants[key];
  }
  return { ...store, collection, wants };
}

export function setQty(store: Store, key: string, variant: string, qty: number): Store {
  const card = { ...(store.collection[key] ?? {}) };
  if (qty <= 0) delete card[variant];
  else card[variant] = Math.min(qty, 999);
  const collection = { ...store.collection, [key]: card };
  if (!Object.keys(card).length) delete collection[key];
  return { ...store, collection };
}

export function toggleWant(store: Store, key: string, variant: string): Store {
  const wants = { ...store.wants };
  const current = new Set(wants[key] ?? []);
  if (current.has(variant)) current.delete(variant);
  else current.add(variant);
  if (current.size) wants[key] = [...current];
  else delete wants[key];
  return { ...store, wants };
}

export function setNote(store: Store, key: string, note: string): Store {
  const notes = { ...store.notes };
  if (note.trim()) notes[key] = note;
  else delete notes[key];
  return { ...store, notes };
}

export function addPrinting(store: Store, key: string, variant: string): Store {
  const current = store.overrides[key] ?? { add: [], remove: [] };
  const add = [...new Set([...(current.add ?? []), variant])];
  const remove = (current.remove ?? []).filter((entry) => entry !== variant);
  return { ...store, overrides: { ...store.overrides, [key]: { add, remove } } };
}

export function hidePrinting(store: Store, key: string, variant: string): Store {
  const current = store.overrides[key] ?? { add: [], remove: [] };
  const add = (current.add ?? []).filter((entry) => entry !== variant);
  const remove = [...new Set([...(current.remove ?? []), variant])];
  return { ...store, overrides: { ...store.overrides, [key]: { add, remove } } };
}

export function clearOverrides(store: Store, key: string): Store {
  const overrides = { ...store.overrides };
  delete overrides[key];
  return { ...store, overrides };
}

/* -------------------------------------------------------------------- lists */

export function setList(store: Store, list: MasterList): Store {
  const exists = store.lists.some((entry) => entry.id === list.id);
  const lists = exists ? store.lists.map((entry) => (entry.id === list.id ? list : entry)) : [...store.lists, list];
  return { ...store, lists };
}

export function patchList(store: Store, id: string, patch: Partial<MasterList>): Store {
  return { ...store, lists: store.lists.map((list) => (list.id === id ? { ...list, ...patch } : list)) };
}

export function patchListConfig(store: Store, id: string, patch: Partial<ListConfig>): Store {
  return {
    ...store,
    lists: store.lists.map((list) =>
      list.id === id ? { ...list, config: { ...list.config, ...patch } } : list,
    ),
  };
}

export function removeList(store: Store, id: string): Store {
  return { ...store, lists: store.lists.filter((list) => list.id !== id) };
}

/** Put one card key before or after another card key in a custom set. */
export function moveCardKey(keys: string[], key: string, targetKey: string, after: boolean): string[] {
  if (key === targetKey) return keys;
  const from = keys.indexOf(key);
  if (from < 0 || !keys.includes(targetKey)) return keys;
  const next = keys.filter((entry) => entry !== key);
  const at = next.indexOf(targetKey);
  next.splice(at + (after ? 1 : 0), 0, key);
  return next;
}

/** Save a custom set order and show it as My order. */
export function setListOrder(store: Store, id: string, keys: string[]): Store {
  return {
    ...store,
    lists: store.lists.map((list) =>
      list.id === id ? { ...list, keys: [...keys], config: { ...list.config, sort: "manual" } } : list,
    ),
  };
}

export function updateSettings(store: Store, patch: Partial<Settings>): Store {
  return { ...store, settings: { ...store.settings, ...patch } };
}

export function wantMissing(store: Store, entries: ResolvedCard[]): Store {
  const wants = { ...store.wants };
  for (const entry of entries) {
    const own = store.collection[entry.card.key] ?? {};
    const current = new Set(wants[entry.card.key] ?? []);
    for (const variant of entry.variants) {
      if ((own[variant] ?? 0) === 0) current.add(variant);
    }
    if (current.size) wants[entry.card.key] = [...current];
  }
  return { ...store, wants };
}

export function clearWants(store: Store): Store {
  return { ...store, wants: {} };
}

/* ------------------------------------------------------------- cloud stamps */

const STAMP_KEY = "master-set-helper/store/v1/updated";

/** When this browser last changed the saved collection. */
export function loadLocalStamp(): number {
  try {
    const raw = localStorage.getItem(STAMP_KEY);
    const value = raw ? Number(raw) : 0;
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export function saveLocalStamp(stamp: number): void {
  try {
    localStorage.setItem(STAMP_KEY, String(stamp));
  } catch {
    /* storage may be full or blocked */
  }
}

/** True when the store holds more than the starter layout. */
export function hasStoreData(store: Store): boolean {
  if (Object.keys(store.collection).length) return true;
  if (Object.keys(store.wants).length) return true;
  if (Object.keys(store.notes).length) return true;
  if (Object.keys(store.overrides).length) return true;
  if (store.lists.some((list) => list.kind !== "set" || !!list.recipeId)) return true;
  const seeds = new Set(STARTER_SETS.map((item) => item.setId));
  return store.lists.some((list) => !seeds.has(list.setId ?? ""));
}

/** Two lists are the same collection when they point at the same set or subject. */
function listIdentity(list: MasterList): string {
  if (list.recipeId) return `recipe:${list.recipeId}`;
  if (list.kind === "set" && list.setId) return `set:${list.setId}`;
  if (list.kind === "species" && list.dex?.length) return `species:${[...list.dex].sort((a, b) => a - b).join(",")}`;
  if (list.kind === "trainer" && list.names?.length)
    return `trainer:${list.names.map((name) => name.toLowerCase()).sort().join("|")}`;
  if (list.kind === "illustrator" && list.artists?.length)
    return `illustrator:${list.artists.map((name) => name.toLowerCase()).sort().join("|")}`;
  if (list.kind === "era" && list.series?.length) return `era:${[...list.series].sort().join("|")}`;
  return `id:${list.id}`;
}

/** Combine two copies: keep all cards, wants and lists from both. */
export function mergeStores(base: Store, extra: Store): Store {
  const collection: Store["collection"] = {};
  for (const source of [extra.collection, base.collection]) {
    for (const [key, variants] of Object.entries(source)) {
      const bucket = (collection[key] ??= {});
      for (const [variant, qty] of Object.entries(variants)) {
        const value = Math.max(bucket[variant] ?? 0, qty ?? 0);
        if (value > 0) bucket[variant] = value;
      }
      if (!Object.keys(bucket).length) delete collection[key];
    }
  }
  const wants: Store["wants"] = {};
  for (const source of [extra.wants, base.wants]) {
    for (const [key, variants] of Object.entries(source)) {
      wants[key] = [...new Set([...(wants[key] ?? []), ...variants])];
    }
  }
  const lists = [...base.lists];
  const seen = new Set(lists.map(listIdentity));
  for (const list of extra.lists) {
    const key = listIdentity(list);
    if (seen.has(key)) continue;
    seen.add(key);
    lists.push(list);
  }
  return {
    // Keep the lower version. When either copy is older than version 6, the
    // merged collection still needs the printing migration after it loads.
    version: Math.min(base.version, extra.version),
    settings: base.settings,
    collection,
    wants,
    notes: { ...extra.notes, ...base.notes },
    overrides: { ...extra.overrides, ...base.overrides },
    lists,
  };
}

/* ---------------------------------------------------------------- backup io */

export function exportStore(store: Store): void {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `master-set-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function importStore(text: string): Store {
  const parsed = JSON.parse(text) as Partial<Store>;
  if (!parsed || typeof parsed !== "object" || !parsed.lists || !parsed.collection) {
    throw new Error("That file is not a Master Set Helper backup.");
  }
  return migrate(parsed);
}

export function backupSize(store: Store): number {
  try {
    return new Blob([JSON.stringify(store)]).size;
  } catch {
    return 0;
  }
}
