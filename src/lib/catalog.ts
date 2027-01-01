import { TRAINER_CAMEOS } from "./cameos";
import { TRAINER_PEOPLE } from "./people";
import SET_PROMOS from "./set-promos.json";
import type {
  ArtistEntry,
  Card,
  Catalog,
  ListConfig,
  ListStats,
  MasterList,
  ResolvedCard,
  SetInfo,
  SpeciesEntry,
  Store,
  TrainerEntry,
} from "./types";

const BASE_URL = import.meta.env.BASE_URL;

/* ------------------------------------------------------------------ images */

export const cardImage = (setId: string, number: string) =>
  `https://images.pokemontcg.io/${setId}/${encodeURIComponent(number)}.png`;

/**
 * The logo image for a set. images.pokemontcg.io has no logo file for the
 * newest sets, so those fall back to the Scrydex image host, which the
 * pokemontcg.io API itself uses.
 */
export function setLogoUrl(set: SetInfo): string {
  if (set.logo) return `https://images.pokemontcg.io/${set.id}/logo.png`;
  return `https://images.scrydex.com/pokemon/${set.id}-logo/logo`;
}

const scrydexCard = (card: Card, large: boolean) =>
  `https://images.scrydex.com/pokemon/${card.key}/${large ? "large" : "small"}`;
// The old TCGdex promo folders have missing scans. Scrydex has them all.
const TCGDEX_PROMO = ["https://assets.tcgdex.net/en/me/mep/", "https://assets.tcgdex.net/en/sv/svp/"];

/** The picture URLs to try for a card, best first. A second host covers a broken picture. */
export function cardArtSources(card: Card, large = false): string[] {
  // An undefined image base uses the default card host. An empty string means
  // the card has no picture, so it must not fall through to that host.
  if (card.img === undefined) return [cardImage(card.setId, card.number), scrydexCard(card, large)];
  if (card.img === "") return [];
  const base = card.img;
  const promo = TCGDEX_PROMO.some((prefix) => base.startsWith(prefix));
  const scrydex = base.startsWith("https://images.scrydex.com/");
  const local = !/^https?:/i.test(base);
  let primary: string;
  if (promo) primary = scrydexCard(card, large);
  else if (scrydex) primary = `${base}/${large ? "large" : "small"}`;
  // A saved scan, a TCGdex folder, or a card host name without a suffix.
  else if (/\.(png|jpe?g|webp)$/i.test(base)) primary = base.startsWith("http") ? base : `${BASE_URL}${base}`;
  else if (base.startsWith("https://images.pokemontcg.io/")) primary = `${base}${large ? "_hires" : ""}.png`;
  else primary = `${base}/${large ? "high" : "low"}.png`;
  // Saved scans and image sources that already name a card need no fallback.
  return promo || scrydex || local ? [primary] : [primary, scrydexCard(card, large)];
}

/* ------------------------------------------------------------------- load */

let pending: Promise<Catalog> | null = null;

// The reverse holo list is small and separate, so the card file stays the same.
// When it is missing, the app falls back to the older set and rarity rules.
interface RawReverse {
  updated?: string;
  sets?: Record<string, string[]>;
}

interface RawPrintings {
  updated?: string;
  labels?: Record<string, string>;
  cards?: Record<string, string[]>;
}

export function loadCatalog(): Promise<Catalog> {
  if (!pending) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    const cards = fetch(`${BASE_URL}data/catalog.json`, { cache: "no-cache", signal: controller.signal }).then(
      (res) => {
        if (!res.ok) throw new Error(`Catalog request failed (${res.status})`);
        return res.json();
      },
    );
    const reverse: Promise<RawReverse | null> = fetch(`${BASE_URL}data/reverse.json`, {
      cache: "no-cache",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    const printings: Promise<RawPrintings | null> = fetch(`${BASE_URL}data/printings.json`, {
      cache: "no-cache",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    pending = Promise.all([cards, reverse, printings])
      .then(([raw, list, kinds]) => build(raw, list, kinds))
      .catch((cause: unknown) => {
        // Let the Retry button try again instead of keeping the failed request.
        pending = null;
        if (cause instanceof DOMException && cause.name === "AbortError") {
          throw new Error("The catalog took too long to load. Check your connection and try again.");
        }
        const message = cause instanceof Error ? cause.message : String(cause);
        if (message.startsWith("Catalog request failed")) throw cause;
        throw new Error("Could not load the catalog. Check your connection and try again.");
      })
      .finally(() => clearTimeout(timer));
  }
  return pending;
}

interface RawCatalog {
  generated: string;
  sets: SetInfo[];
  cards: [number, string, string, string, string, string, string, string, (string | null)?, string?][];
  cameos?: Record<string, string[]>;
}

function numberSort(number: string, fallback: number): number {
  const match = /^([A-Za-z]*)(\d+)([a-z]*)$/.exec(number);
  if (!match) return 100000 + fallback;
  const prefix = match[1] ? 1 : 0;
  return prefix * 100000 + Number(match[2]) + fallback / 1000;
}

const FORM_PREFIX =
  /^(Alolan|Galarian|Hisuian|Paldean|Dark|Light|Shining|Mega|Primal|Radiant|Detective|Origin Forme|Altered Forme|Team Rocket's|Team Aqua's|Team Magma's)\s+/i;
const FORM_SUFFIX = /\s+(ex|EX|GX|V|VMAX|VSTAR|V-UNION|BREAK|Star|δ|LV\.X|Prime|LEGEND)$/i;

export function speciesName(cardName: string): string {
  return cardName.replace(FORM_SUFFIX, "").replace(FORM_PREFIX, "").trim() || cardName;
}

/** Split a credit such as "Ken Sugimori/Yusuke Ohmura" into single illustrators. */
function splitArtists(credit: string): string[] {
  const clean = credit.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const parts = clean
    .split(/\s*(?:\/|\+|&|,)\s*/)
    .map((part) => part.replace(/^Direc\.\s*/i, "").trim())
    .filter(Boolean);
  return [...new Set(parts.length ? parts : [clean])];
}

function build(raw: RawCatalog, reverse?: RawReverse | null, printings?: RawPrintings | null): Catalog {
  registerPrintingLabels(printings?.labels);
  const printingsByKey = printings?.cards ?? {};
  const sets = [...raw.sets].sort((a, b) => Number(b.released.slice(0, 4)) - Number(a.released.slice(0, 4)));
  const setByIndex = new Map<number, SetInfo>();
  raw.sets.forEach((set) => setByIndex.set(set.index, set));

  // Card keys that have a reverse holo printing. Null when the list is absent.
  const reverseKeys = reverse?.sets
    ? new Set(
        Object.entries(reverse.sets).flatMap(([setId, numbers]) =>
          Array.isArray(numbers) ? numbers.map((number) => `${setId}-${number}`) : [],
        ),
      )
    : null;

  const cards: Card[] = [];
  const byKey = new Map<string, Card>();
  const bySet = new Map<string, Card[]>();
  const setById = new Map(sets.map((set) => [set.id, set]));
  const dexCounts = new Map<number, number>();
  const artistCounts = new Map<string, number>();

  raw.cards.forEach((row, i) => {
    const [setIndex, number, name, supertype, subtypes, rarity, types, dex, imageBase, artist] = row;
    const set = setByIndex.get(setIndex);
    if (!set) return;
    const kinds = printingsByKey[`${set.id}-${number}`];
    const card: Card = {
      key: `${set.id}-${number}`,
      setIndex,
      setId: set.id,
      number,
      name,
      supertype: supertype as Card["supertype"],
      subtypes: subtypes ? subtypes.split("|") : [],
      rarity,
      types: types ? types.split("|") : [],
      dex: dex ? dex.split("|").map(Number) : [],
      sort: numberSort(number, i),
      img: imageBase === "" ? "" : imageBase || undefined,
      artist: artist ? artist.replace(/\s+/g, " ").trim() : undefined,
      artists: artist ? splitArtists(artist) : [],
      reverse: reverseKeys ? reverseKeys.has(`${set.id}-${number}`) : undefined,
      printings: Array.isArray(kinds) && kinds.length ? kinds : undefined,
    };
    cards.push(card);
    byKey.set(card.key, card);
    card.artists.forEach((name) => artistCounts.set(name, (artistCounts.get(name) ?? 0) + 1));
    card.dex.forEach((dex) => dexCounts.set(dex, (dexCounts.get(dex) ?? 0) + 1));
    const bucket = bySet.get(set.id);
    if (bucket) bucket.push(card);
    else bySet.set(set.id, [card]);
  });

  for (const bucket of bySet.values()) bucket.sort((a, b) => a.sort - b.sort);

  const seriesCounts = new Map<string, number>();
  sets.forEach((set) => seriesCounts.set(set.series, (seriesCounts.get(set.series) ?? 0) + 1));
  const series = [...seriesCounts.keys()];

  // Species index: one row per National Dex number, named after its most
  // common plain card name ("Pikachu", not "Radiant Pikachu").
  const nameCounts = new Map<number, Map<string, number>>();
  const trainerCounts = new Map<string, number>();
  for (const card of cards) {
    if (card.supertype === "T") trainerCounts.set(card.name, (trainerCounts.get(card.name) ?? 0) + 1);
    for (const dex of card.dex) {
      let names = nameCounts.get(dex);
      if (!names) nameCounts.set(dex, (names = new Map()));
      const clean = speciesName(card.name);
      names.set(clean, (names.get(clean) ?? 0) + 1);
    }
  }
  const species: SpeciesEntry[] = [...nameCounts.entries()].map(([dex, names]) => {
    let best = "";
    let bestCount = -1;
    for (const [name, count] of names) {
      if (count > bestCount || (count === bestCount && name.length < best.length)) {
        best = name;
        bestCount = count;
      }
    }
    return { dex, name: best, count: dexCounts.get(dex) ?? 0 };
  });
  species.sort((a, b) => a.dex - b.dex);

  const trainers: TrainerEntry[] = [...trainerCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const artists: ArtistEntry[] = [...artistCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const cameos = new Map<number, string[]>();
  for (const [dexKey, keys] of Object.entries(raw.cameos ?? {})) {
    const dex = Number(dexKey);
    if (!Number.isFinite(dex) || !Array.isArray(keys)) continue;
    const kept = keys.filter((key) => byKey.has(key));
    if (kept.length) cameos.set(dex, kept);
  }

  return { generated: raw.generated, sets, cards, byKey, bySet, setById, series, species, trainers, artists, cameos };
}

/* ------------------------------------------------------------------ labels */

export const VARIANT_LABELS: Record<string, string> = {
  normal: "Normal",
  holofoil: "Holo",
  reverse: "Reverse Holo",
  firstEdition: "1st Edition",
  stamp: "Stamped",
  promo: "Promo",
};

let printingKinds: string[] = ["normal", "holofoil", "reverse", "firstEdition", "stamp"];

function registerPrintingLabels(labels?: Record<string, string> | null) {
  if (!labels) return;
  for (const [kind, label] of Object.entries(labels)) {
    if (typeof label === "string" && label) VARIANT_LABELS[kind] = label;
  }
  printingKinds = [...new Set([...printingKinds, ...Object.keys(labels)])].filter((kind) => kind !== "promo");
}

/** Every printing kind known to the data, sorted by its label. */
export function printingKindOptions(): string[] {
  return [...printingKinds].sort((a, b) => variantLabel(a).localeCompare(variantLabel(b)));
}

export function variantLabel(kind: string): string {
  if (VARIANT_LABELS[kind]) return VARIANT_LABELS[kind];
  if (!kind) return "";
  const spaced = /[-_\s]/.test(kind);
  const label = spaced
    ? kind
        .split(/[-_\s]+/)
        .filter(Boolean)
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ")
    : kind.charAt(0).toUpperCase() + kind.slice(1).replace(/([A-Z])/g, " $1");
  if (!spaced && /Ball$/.test(kind) && !/Reverse Holo$/.test(label)) return `${label} Reverse Holo`;
  return label || kind;
}

export const ACCENTS: Record<string, { label: string; a: string; b: string }> = {
  violet: { label: "Ultraviolet", a: "#8b7bff", b: "#48e0c8" },
  ember: { label: "Ember", a: "#ff8a5b", b: "#ffd166" },
  tide: { label: "Tide", a: "#49c6ff", b: "#7b8cff" },
  bloom: { label: "Bloom", a: "#ff7ab8", b: "#b58bff" },
  moss: { label: "Moss", a: "#8be08a", b: "#42d6b4" },
  mono: { label: "Graphite", a: "#c8cfdb", b: "#7f8ea3" },
};

export function accentColors(key: string) {
  return ACCENTS[key] ?? ACCENTS.violet;
}

export const TYPE_COLORS: Record<string, string> = {
  Grass: "#6ed49b",
  Fire: "#ff8b63",
  Water: "#5fb0ff",
  Lightning: "#ffd166",
  Psychic: "#c792ff",
  Fighting: "#f08a5d",
  Darkness: "#8b9ad6",
  Metal: "#a9b6c8",
  Dragon: "#a993ff",
  Fairy: "#ff9ecb",
  Colorless: "#c9d0db",
};

/* ------------------------------------------------------------ variant rules */

const NO_FIRST_EDITION = new Set(["base4", "base6"]);
const FIRST_EDITION_SERIES = new Set(["Base", "Gym", "Neo"]);
const PROMO_SET = /promo|promotional|league|prerelease|mcdonald/i;
const PROMO_IDS = /^(smp|svp|swshp|xyp|bwp|dpp|hsp|np|basep|bp|mep)$/;
const ULTRA_RARITY =
  /ultra|secret|rainbow|illustration|hyper|double rare|shiny|ace spec|rare ace|vmax|vstar|v union|tag team|gx\b|\bex\b|prime|legend|break|prism|radiant|amazing|classic collection|black white rare|futuristic|mega_attack|pikachu rare/i;

export function isPromoSet(set: SetInfo): boolean {
  return PROMO_SET.test(set.name) || /^(smp|svp|swshp|xyp|bwp|dpp)$/.test(set.id);
}

export function hasReverse(set: SetInfo): boolean {
  if (isPromoSet(set)) return false;
  if (set.series === "Other") return false;
  const year = Number(set.released.slice(0, 4));
  return year >= 2002;
}

export function isHoloRarity(rarity: string): boolean {
  if (!rarity) return false;
  const value = rarity.toLowerCase();
  if (value === "common" || value === "uncommon" || value === "rare" || value === "promo") return false;
  return /holo|rare|ultra|illustration|hyper|amazing|radiant|shiny|ace spec|vmax|vstar|v union|gx|ex\b|prime|legend|break|prism|classic/i.test(
    value,
  );
}

export function hasFirstEdition(set: SetInfo): boolean {
  return (
    FIRST_EDITION_SERIES.has(set.series) &&
    !NO_FIRST_EDITION.has(set.id) &&
    !isPromoSet(set) &&
    !PROMO_IDS.test(set.id)
  );
}

function isUltra(rarity: string): boolean {
  return ULTRA_RARITY.test(rarity) || rarity === "Rare Secret";
}

/** The printing slots a card is likely to have in a master set. */
export function baseVariants(card: Card, set: SetInfo): string[] {
  if (card.printings?.length) return [...card.printings];
  const out: string[] = [isHoloRarity(card.rarity) ? "holofoil" : "normal"];
  if (card.reverse === true) {
    out.push("reverse");
  } else if (card.reverse === undefined && hasReverse(set)) {
    // No reverse holo list loaded. Keep the older set and rarity rule as a guess.
    const year = Number(set.released.slice(0, 4));
    if (!isUltra(card.rarity) && (year < 2011 || !isHoloRarity(card.rarity))) out.push("reverse");
  }
  if (hasFirstEdition(set)) out.push("firstEdition");
  return out;
}

const BASIC_PRINTING_KINDS = ["normal", "holofoil", "nonHolo", "reverse", "firstEdition"];
const REVERSE_PATTERN_KINDS = new Set([
  "pokeBall",
  "masterBall",
  "energyPattern",
  "friendBall",
  "loveBall",
  "quickBall",
  "duskBall",
  "anniversaryReverse",
]);

/** Pick the closest new printing for an owned printing that the data dropped. */
function pickMigratedVariant(from: string, variants: string[]): string | null {
  if (variants.includes(from)) return from;
  const basic = variants.find((kind) => BASIC_PRINTING_KINDS.includes(kind));
  const prefer = (order: string[]) => order.find((kind) => variants.includes(kind));
  if (from === "normal") {
    return prefer(["normal", "holofoil", "nonHolo", "reverse", "firstEdition"]) ?? variants[0] ?? null;
  }
  if (from === "holofoil" || from === "cosmos" || from === "crackedIce") {
    // TCGplayer's old "Holo" slot became Cosmos Holo or Cracked Ice Holo on
    // cards from the Cosmos era, and a corrected pattern can move a tick
    // between Cosmos Holo and Cracked Ice Holo. Keep it on the real holo slot.
    return (
      prefer([from, "cosmos", "crackedIce", "holofoil", "normal", "nonHolo", "reverse", "firstEdition"]) ??
      variants[0] ??
      null
    );
  }
  if (from === "reverse") {
    return (
      prefer(["reverse"]) ??
      variants.find((kind) => REVERSE_PATTERN_KINDS.has(kind)) ??
      prefer(["holofoil", "normal", "nonHolo"]) ??
      basic ??
      variants[0] ??
      null
    );
  }
  if (from === "firstEdition") {
    return prefer(["firstEdition", "holofoil", "normal", "nonHolo"]) ?? basic ?? variants[0] ?? null;
  }
  return basic ?? variants[0] ?? null;
}

/**
 * Move owned and wanted printings that are no longer in the printing list to
 * the closest real printing, so a collection keeps its progress after the
 * printing update. This covers both the old guessed printings and renamed
 * kinds such as Holo to Cosmos Holo or Cosmos Holo to Cracked Ice Holo. Cards
 * with hand-added or hidden printings keep their own setup.
 */
export function migrateStorePrintings(store: Store, catalog: Catalog): Store {
  // Without printing data every card would look unchanged. Keep the old
  // version so the migration runs again when the file loads.
  if (!catalog.cards.some((card) => card.printings?.length)) return store;
  const collection = { ...store.collection };
  const wants = { ...store.wants };
  const keys = new Set([...Object.keys(collection), ...Object.keys(wants)]);
  for (const key of keys) {
    if (store.overrides[key]) continue;
    const card = catalog.byKey.get(key);
    if (!card?.printings?.length) continue;
    const set = catalog.setById.get(card.setId);
    if (!set) continue;
    const newBase = baseVariants(card, set);
    const stale = (kind: string) => !newBase.includes(kind);
    const ownRow = collection[key];
    const list = wants[key];
    const staleOwn = !!ownRow && Object.keys(ownRow).some(stale);
    const staleWant = !!list && list.some(stale);
    if (!staleOwn && !staleWant) continue;

    let nextOwn = ownRow;
    if (ownRow && staleOwn) {
      const moved: Record<string, number> = {};
      for (const [kind, qty] of Object.entries(ownRow)) {
        const target = stale(kind) ? pickMigratedVariant(kind, newBase) : kind;
        const into = target ?? kind;
        moved[into] = Math.max(moved[into] ?? 0, qty);
      }
      if (Object.keys(moved).length) collection[key] = moved;
      else delete collection[key];
      nextOwn = moved;
    }

    if (list && staleWant) {
      const owned = nextOwn ?? {};
      const next: string[] = [];
      for (const kind of list) {
        const target = stale(kind) ? pickMigratedVariant(kind, newBase) : kind;
        const into = target ?? kind;
        if (!next.includes(into) && !((owned[into] ?? 0) > 0)) next.push(into);
      }
      if (next.length) wants[key] = next;
      else delete wants[key];
    }
  }
  return { ...store, version: Math.max(store.version, 6), collection, wants };
}

export function variantsFor(
  card: Card,
  set: SetInfo,
  config?: ListConfig,
  store?: Store,
): string[] {
  const override = store?.overrides[card.key];
  const base = baseVariants(card, set);
  const all = [...base, ...(override?.add ?? [])];
  const removed = new Set(override?.remove ?? []);
  const seen = new Set<string>();
  return all.filter((variant) => {
    if (seen.has(variant)) return false;
    seen.add(variant);
    if (removed.has(variant)) return false;
    // A printing added by hand always shows, even when its kind is switched
    // off for the whole list.
    if (override?.add?.includes(variant)) return true;
    if (config && config.variants[variant] === false) return false;
    return true;
  });
}

/** Promo cards made for the products of a set, for grandmaster lists. */
export function setPromoCards(catalog: Catalog, setId: string): Card[] {
  const keys = (SET_PROMOS as Record<string, string[]>)[setId];
  if (!keys?.length) return [];
  const cards: Card[] = [];
  for (const key of keys) {
    const card = catalog.byKey.get(key);
    if (card) cards.push(card);
  }
  return cards;
}

// The 27 First Partner Illustration promos of 30th Celebration (MEP 037 to
// 063) are nine connected 3-card panoramas. A binder page holds three
// panoramas, so the run starts at the top of a page: other set promos fill the
// gap in front of it.
const FIRST_PARTNER_SET = "me55";
const FIRST_PARTNER_KEYS = new Set(
  Array.from({ length: 27 }, (_, index) => `mep-${37 + index}`),
);
const BINDER_ROW = 3;
export const BINDER_PAGE = 9;

/**
 * Move other set promos in front of the First Partner run to start a page.
 * Split printings add one row for each printing, so count rows per card.
 */
function alignFirstPartnerPromos(out: ResolvedCard[], split: boolean): ResolvedCard[] {
  const rows = (entry: ResolvedCard) => (split ? entry.variants.length : 1);
  const first = out.findIndex((entry) => FIRST_PARTNER_KEYS.has(entry.card.key));
  if (first < 0) return out;
  let last = first;
  while (last + 1 < out.length && FIRST_PARTNER_KEYS.has(out[last + 1].card.key)) last += 1;
  // Leave a run alone when another card splits it in two.
  if (out.slice(last + 1).some((entry) => FIRST_PARTNER_KEYS.has(entry.card.key))) return out;

  const promoKeys = new Set((SET_PROMOS as Record<string, string[]>)[FIRST_PARTNER_SET] ?? []);
  const others = out
    .slice(last + 1)
    .filter((entry) => promoKeys.has(entry.card.key) && !FIRST_PARTNER_KEYS.has(entry.card.key));
  const rowsBefore = out.slice(0, first).reduce((sum, entry) => sum + rows(entry), 0);
  if (!others.length || rowsBefore % BINDER_PAGE === 0) return out;

  // Take the earliest other promos that fill the gap exactly. Fall back to a
  // full row when the other promos cannot fill the gap to a page break.
  const pick = (need: number): ResolvedCard[] => {
    const best: (ResolvedCard[] | undefined)[] = Array.from({ length: need + 1 });
    best[0] = [];
    for (const entry of others) {
      const count = rows(entry);
      for (let sum = need; sum >= count; sum -= 1) {
        const prev = best[sum - count];
        if (prev && !best[sum]) best[sum] = [...prev, entry];
      }
    }
    return best[need] ?? [];
  };
  const pageGap = BINDER_PAGE - (rowsBefore % BINDER_PAGE);
  const rowGap = (BINDER_ROW - (rowsBefore % BINDER_ROW)) % BINDER_ROW;
  const picked = pick(pageGap);
  const shift = picked.length ? picked : rowGap && rowGap !== pageGap ? pick(rowGap) : [];
  if (!shift.length) return out;

  const moved = new Set(shift.map((entry) => entry.card.key));
  const rest = out.filter((entry) => !moved.has(entry.card.key));
  const at = rest.findIndex((entry) => FIRST_PARTNER_KEYS.has(entry.card.key));
  return [...rest.slice(0, at), ...shift, ...rest.slice(at)];
}

// The Classic Collection mini sets, paired with their anniversary set.
const CLASSIC_COLLECTION: Record<string, string> = {
  cel25: "cel25c",
  me55: "me55c",
};

/** The Classic Collection mini set paired with a set, such as the 25th or 30th set. */
export function classicCollectionSet(catalog: Catalog, setId: string): SetInfo | undefined {
  const classicId = CLASSIC_COLLECTION[setId];
  return classicId ? catalog.setById.get(classicId) : undefined;
}

/** The Classic Collection cards that belong with a set. */
export function classicCollectionCards(catalog: Catalog, setId: string): Card[] {
  const set = classicCollectionSet(catalog, setId);
  return set ? catalog.bySet.get(set.id) ?? [] : [];
}

export function isSecret(card: Card, set: SetInfo): boolean {
  if (set.total <= set.printed) return false;
  const num = Number(card.number);
  if (!Number.isFinite(num)) return false;
  // Classic Collection sets keep the original card numbers (Charizard is 4 in a
  // 25-card set). A number past the set size is that old number, not a secret.
  if (num > set.total) return false;
  return num > set.printed;
}

/* ------------------------------------------------------------ list resolve */

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function trainerProbe(name: string) {
  const safe = escapeRegExp(name);
  return {
    name,
    cameo: TRAINER_CAMEOS[name] ?? [],
    own: new RegExp(`^${safe}['’]s `, "i"),
    word: new RegExp(`(^|[^a-z0-9])${safe}([^a-z0-9]|$)`, "i"),
  };
}

type TrainerProbe = ReturnType<typeof trainerProbe>;

/** True when a card belongs to a character's Trainer master set by name. */
function trainerNameMatch(probe: TrainerProbe, card: Card): boolean {
  return probe.own.test(card.name) || (card.supertype === "T" && probe.word.test(card.name));
}

function trainerCameoOwners(probes: TrainerProbe[]): Map<string, string[]> {
  const owners = new Map<string, string[]>();
  for (const probe of probes) {
    for (const key of probe.cameo) {
      const list = owners.get(key) ?? [];
      if (!list.includes(probe.name)) list.push(probe.name);
      owners.set(key, list);
    }
  }
  return owners;
}

/**
 * Split a card for a Trainer list. A card named after a character is always a
 * named card. A cameo card is extra only when no name in the list matches it.
 */
function trainerCardOwners(probes: TrainerProbe[], cameoOwners: Map<string, string[]>, card: Card) {
  const named: string[] = [];
  for (const probe of probes) {
    if (trainerNameMatch(probe, card)) named.push(probe.name);
  }
  const cameoOnly = (cameoOwners.get(card.key) ?? []).filter((name) => !named.includes(name));
  return { named, cameoOnly };
}

/** True for the master sets that have optional secondary cameo cards. */
export function supportsCameos(kind: MasterList["kind"]): boolean {
  return kind === "species" || kind === "trainer";
}

/** Card keys of the secondary cameos for a species, without main cards or repeats. */
function speciesCameoKeys(catalog: Catalog, dex: number): string[] {
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const key of catalog.cameos.get(dex) ?? []) {
    if (seen.has(key)) continue;
    seen.add(key);
    const card = catalog.byKey.get(key);
    if (!card || card.dex.includes(dex)) continue;
    keys.push(key);
  }
  return keys;
}

/** Card totals for each species, with and without cameo cards. */
export function speciesCardCounts(
  catalog: Catalog,
): Map<number, { cards: number; cameos: number; total: number }> {
  const counts = new Map<number, { cards: number; cameos: number; total: number }>();
  for (const entry of catalog.species) {
    counts.set(entry.dex, { cards: entry.count, cameos: 0, total: entry.count });
  }
  for (const dex of catalog.cameos.keys()) {
    const entry = counts.get(dex);
    if (!entry) continue;
    entry.cameos = speciesCameoKeys(catalog, dex).length;
    entry.total = entry.cards + entry.cameos;
  }
  return counts;
}

/** Named characters for the Trainers tab. Each needs a Trainer card in the
 * catalog or a card where the character stands in the art. */
export function trainerPeople(catalog: Catalog): string[] {
  const trainerCards = new Set(catalog.trainers.map((entry) => entry.name));
  return TRAINER_PEOPLE.filter(
    (name) =>
      trainerCards.has(name) ||
      (TRAINER_CAMEOS[name]?.some((key) => catalog.byKey.has(key)) ?? false),
  ).sort((a, b) => a.localeCompare(b));
}

/** Number of named cards and art cameo cards for each named character. */
export function trainerCardCounts(
  catalog: Catalog,
  names: string[],
): Map<string, { cards: number; cameos: number }> {
  const probes = names.map(trainerProbe);
  const counts = new Map(names.map((name) => [name, { cards: 0, cameos: 0 }]));
  const cameoOwners = trainerCameoOwners(probes);
  const possessive = /['’]s /i;
  for (const card of catalog.cards) {
    if (!cameoOwners.has(card.key) && card.supertype !== "T" && !possessive.test(card.name)) continue;
    const { named, cameoOnly } = trainerCardOwners(probes, cameoOwners, card);
    for (const name of named) {
      const entry = counts.get(name);
      if (entry) entry.cards += 1;
    }
    for (const name of cameoOnly) {
      const entry = counts.get(name);
      if (entry) entry.cameos += 1;
    }
  }
  return counts;
}

export function listCards(catalog: Catalog, list: MasterList, store?: Store): ResolvedCard[] {
  const excluded = new Set(list.exclude ?? []);
  let cards: Card[] = [];
  let cameoKeys: Set<string> | null = null;

  switch (list.kind) {
    case "set":
      cards = catalog.bySet.get(list.setId ?? "") ?? [];
      break;
    case "species": {
      const dex = new Set(list.dex ?? []);
      const primary = catalog.cards.filter((card) => card.dex.some((d) => dex.has(d)));
      if (list.config.cameo) {
        const seen = new Set(primary.map((card) => card.key));
        cameoKeys = new Set<string>();
        const extra: Card[] = [];
        for (const d of dex) {
          for (const key of speciesCameoKeys(catalog, d)) {
            if (seen.has(key)) continue;
            const card = catalog.byKey.get(key);
            if (!card) continue;
            seen.add(key);
            cameoKeys.add(key);
            extra.push(card);
          }
        }
        cards = [...primary, ...extra];
      } else {
        cards = primary;
      }
      break;
    }
    case "trainer": {
      // A Trainer list holds the Trainer cards of that name and the cards named
      // after the character (such as N's Zorua). Art cameos are extra cards and
      // show only when the list has them switched on.
      const probes = (list.names ?? []).map(trainerProbe);
      const cameoOwners = trainerCameoOwners(probes);
      const extras = new Set<string>();
      cards = [];
      for (const card of catalog.cards) {
        const { named, cameoOnly } = trainerCardOwners(probes, cameoOwners, card);
        if (named.length) {
          cards.push(card);
        } else if (cameoOnly.length) {
          extras.add(card.key);
          if (list.config.cameo) cards.push(card);
        }
      }
      if (list.config.cameo) cameoKeys = extras;
      break;
    }
    case "illustrator": {
      const names = new Set(list.artists ?? []);
      cards = catalog.cards.filter((card) => card.artists.some((name) => names.has(name)));
      break;
    }
    case "era": {
      const series = new Set(list.series ?? []);
      cards = catalog.cards.filter((card) => series.has(setOf(catalog, card).series));
      break;
    }
    case "recipe": {
      const rule = list.rule ?? {};
      const keys = rule.cards?.length ? new Set(rule.cards) : null;
      const sets = rule.sets?.length ? new Set(rule.sets) : null;
      const number = rule.number ? new RegExp(rule.number, "i") : null;
      const rarity = rule.rarity ? new RegExp(rule.rarity, "i") : null;
      const name = rule.name ? new RegExp(rule.name, "i") : null;
      const since = rule.since ?? null;
      const cameos = rule.cameos?.length ? new Set(rule.cameos) : null;
      cards = catalog.cards.filter(
        (card) =>
          ((!keys || keys.has(card.key)) &&
            (!sets || sets.has(card.setId)) &&
            (!number || number.test(card.number)) &&
            (!rarity || rarity.test(card.rarity)) &&
            (!name || name.test(card.name)) &&
            (!since || setOf(catalog, card).released >= since)) ||
          !!cameos?.has(card.key),
      );
      break;
    }
    case "custom":
      cards = (list.keys ?? []).map((key) => catalog.byKey.get(key)).filter((card): card is Card => !!card);
      break;
  }

  if (list.config.promos && list.kind === "set" && list.setId) {
    const seen = new Set(cards.map((card) => card.key));
    const promos = setPromoCards(catalog, list.setId).filter((card) => !seen.has(card.key));
    cards = [...cards, ...promos];
  }

  if (list.config.classic && list.kind === "set" && list.setId) {
    const seen = new Set(cards.map((card) => card.key));
    const classic = classicCollectionCards(catalog, list.setId).filter((card) => !seen.has(card.key));
    cards = [...cards, ...classic];
  }

  if (list.series && list.series.length && list.kind !== "era") {
    const series = new Set(list.series);
    cards = cards.filter((card) => series.has(setOf(catalog, card).series));
  }

  let out: ResolvedCard[] = [];
  for (const card of cards) {
    if (excluded.has(card.key)) continue;
    const set = setOf(catalog, card);
    const variants = variantsFor(card, set, list.config, store);
    if (!variants.length) continue;
    out.push({
      card,
      set,
      variants,
      isSecret: isSecret(card, set),
      renderKey: card.key,
      split: false,
      cameo: cameoKeys?.has(card.key) || undefined,
    });
  }

  const byOwnSet = (card: Card) => (list.kind === "set" && card.setId === list.setId ? 0 : 1);

  // A custom list in My order keeps the card order saved in keys.
  if (!(list.kind === "custom" && list.config.sort === "manual")) {
    if (list.config.sort === "name") out.sort((a, b) => a.card.name.localeCompare(b.card.name));
    else if (list.config.sort === "rarity")
      out.sort((a, b) => a.card.rarity.localeCompare(b.card.rarity) || a.card.sort - b.card.sort);
    else
      out.sort(
        (a, b) =>
          byOwnSet(a.card) - byOwnSet(b.card) ||
          a.set.released.localeCompare(b.set.released) ||
          a.card.sort - b.card.sort,
      );
  }

  if (
    list.kind === "set" &&
    list.setId === FIRST_PARTNER_SET &&
    list.config.promos &&
    list.config.sort !== "name" &&
    list.config.sort !== "rarity"
  ) {
    out = alignFirstPartnerPromos(out, list.config.split);
  }

  if (list.config.split) {
    return out.flatMap((entry) =>
      entry.variants.map((variant) => ({
        ...entry,
        variants: [variant],
        renderKey: `${entry.card.key}:${variant}`,
        split: true,
      })),
    );
  }

  return out;
}

export function setOf(catalog: Catalog, card: Card): SetInfo {
  return catalog.setById.get(card.setId) ?? {
    index: card.setIndex,
    id: card.setId,
    name: card.setId,
    series: "",
    printed: 0,
    total: 0,
    released: "",
    code: "",
  };
}

export function computeStats(entries: ResolvedCard[], store: Store): ListStats {
  const variants = new Map<string, { total: number; owned: number }>();
  let ownedCards = 0;
  let ownedSlots = 0;
  let slots = 0;
  let wanted = 0;
  let secrets = 0;
  let ownedSecrets = 0;

  for (const entry of entries) {
    const own = store.collection[entry.card.key] ?? {};
    const wants = store.wants[entry.card.key] ?? [];
    let cardOwned = false;
    for (const variant of entry.variants) {
      const bucket = variants.get(variant) ?? { total: 0, owned: 0 };
      bucket.total += 1;
      slots += 1;
      const owned = (own[variant] ?? 0) > 0;
      if (owned) {
        bucket.owned += 1;
        ownedSlots += 1;
        cardOwned = true;
      }
      if (wants.includes(variant)) wanted += 1;
      variants.set(variant, bucket);
    }
    if (cardOwned) ownedCards += 1;
    if (entry.isSecret) {
      secrets += 1;
      if (cardOwned) ownedSecrets += 1;
    }
  }

  return {
    cards: entries.length,
    ownedCards,
    slots,
    ownedSlots,
    wanted,
    secrets,
    ownedSecrets,
    variants: [...variants.entries()].map(([kind, value]) => ({ kind, ...value })),
  };
}

export function ownedCount(store: Store, key: string): number {
  const map = store.collection[key];
  if (!map) return 0;
  return Object.values(map).reduce((sum, qty) => sum + qty, 0);
}
