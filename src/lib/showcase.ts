// Card details for profile showcases, shared by the profile editor and the
// automatic fill for showcases saved before card details existed.
import { computeStats, listCards } from "./catalog";
import { hasStoreData } from "./collection";
import { pct } from "./format";
import {
  loadProfile,
  saveProfile,
  type Profile,
  type ProfileShowcase,
  type ProfileShowcaseCard,
} from "./social";
import type { Catalog, ListStats, MasterList, ResolvedCard, Store } from "./types";

/** The most cards one showcase stores, to keep the profile document small. */
export const SHOWCASE_CARD_LIMIT = 500;

function cardsFromEntries(
  entries: ResolvedCard[],
  store: Store,
): { cards: ProfileShowcaseCard[]; total: number } {
  const byKey = new Map<string, ProfileShowcaseCard>();
  for (const entry of entries) {
    const own = store.collection[entry.card.key] ?? {};
    const owned = entry.variants.filter((variant) => (own[variant] ?? 0) > 0).length;
    const total = entry.variants.length;
    const current = byKey.get(entry.card.key);
    if (current) {
      current.owned += owned;
      current.total += total;
    } else {
      byKey.set(entry.card.key, { key: entry.card.key, owned, total });
    }
  }
  const all = [...byKey.values()];
  return { cards: all.slice(0, SHOWCASE_CARD_LIMIT), total: all.length };
}

function entryFromEntries(
  base: Pick<ProfileShowcase, "title" | "accent">,
  entries: ResolvedCard[],
  store: Store,
  stats: ListStats = computeStats(entries, store),
): ProfileShowcase {
  const detail = cardsFromEntries(entries, store);
  return {
    title: base.title,
    owned: stats.ownedSlots,
    total: stats.slots,
    pct: pct(stats.ownedSlots, stats.slots),
    accent: base.accent || "violet",
    cards: detail.cards,
    cardTotal: detail.total,
  };
}

export function showcaseEntryForList(
  base: Pick<ProfileShowcase, "title" | "accent">,
  list: MasterList,
  catalog: Catalog,
  store: Store,
): ProfileShowcase {
  return entryFromEntries(base, listCards(catalog, list, store), store);
}

/** True when an old showcase has no card list stored yet. */
export function showcasesNeedCards(profile: Profile): boolean {
  return profile.showcase.some((entry) => entry.cardTotal === null);
}

export interface BackfillResult {
  profile: Profile | null;
  filled: boolean;
}

export interface BackfillOptions {
  /** True when cloud sync finished its merge, so local data is complete for this account. */
  trusted?: boolean;
}

const inflight = new Map<string, Promise<BackfillResult>>();

/**
 * Fills card details into the signed-in collector's old showcases from the
 * lists in this browser. It writes the profile only when a showcase is filled.
 * Without a finished cloud merge, a showcase is skipped when local progress is
 * lower than its saved count, so a partly used device cannot erase progress.
 */
export function backfillOwnShowcases(
  uid: string,
  catalog: Catalog,
  store: Store,
  options: BackfillOptions = {},
): Promise<BackfillResult> {
  const running = inflight.get(uid);
  if (running) return running;
  const work = (async (): Promise<BackfillResult> => {
    const profile = await loadProfile(uid);
    if (!profile || !showcasesNeedCards(profile)) return { profile, filled: false };
    if (!hasStoreData(store)) return { profile, filled: false };
    let filled = false;
    const showcase = profile.showcase.map((entry) => {
      if (entry.cardTotal !== null) return entry;
      const list = store.lists.find((item) => item.title === entry.title);
      if (!list) return entry;
      const entries = listCards(catalog, list, store);
      const stats = computeStats(entries, store);
      if (!options.trusted && stats.ownedSlots < entry.owned) return entry;
      filled = true;
      return entryFromEntries({ title: entry.title, accent: entry.accent }, entries, store, stats);
    });
    if (!filled) return { profile, filled: false };
    const next: Profile = { ...profile, showcase, updatedAt: Date.now() };
    await saveProfile(uid, next);
    return { profile: next, filled: true };
  })().finally(() => inflight.delete(uid));
  inflight.set(uid, work);
  return work;
}
