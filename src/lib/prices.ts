// Market prices from TCGplayer, saved by scripts/build-prices-tcgcsv.mjs as one
// file per set. Prices are a guide, not an offer.
const BASE_URL = import.meta.env.BASE_URL;

export interface SetPrices {
  /** The day the price source last changed, "2026-10-15". */
  updated: string;
  /**
   * Card key ("sv1-8") to printing kind to US dollars. A 0 means the printing
   * has no market price; the site must not show another printing's price for it.
   */
  prices: Record<string, Record<string, number>>;
}

const linkCache = new Map<string, Promise<Record<string, number> | null>>();

/**
 * The TCGplayer product number of every card in one set. This file holds no
 * prices, so a list that spans sets can read many of them cheaply.
 */
export function loadSetLinks(setId: string): Promise<Record<string, number> | null> {
  const hit = linkCache.get(setId);
  if (hit) return hit;
  const task = fetch(`${BASE_URL}data/links/${setId}.json`)
    .then((res) => (res.ok ? (res.json() as Promise<Record<string, number>>) : null))
    .catch(() => null);
  linkCache.set(setId, task);
  return task;
}

/** The TCGplayer page of one card, when its product number is known. */
export function productUrl(productId: number | null | undefined): string | null {
  return typeof productId === "number" && productId > 0 ? `https://www.tcgplayer.com/product/${productId}` : null;
}

/** A TCGplayer search for one card, for a card with no known page. */
export function tcgplayerSearch(name: string, setName: string): string {
  return `https://www.tcgplayer.com/search/pokemon/product?q=${encodeURIComponent(`${name} ${setName}`)}`;
}

const cache = new Map<string, Promise<SetPrices | null>>();
const bookCache = new Map<string, Promise<SetPrices | null>>();
// A printing kind saved in the row at all, even when its price is 0.
const hasOwn = (row: Record<string, number>, variant: string) => Object.prototype.hasOwnProperty.call(row, variant);

/** Load one set's prices. The result is kept, so a page turn is instant. */
export function loadSetPrices(setId: string): Promise<SetPrices | null> {
  const hit = cache.get(setId);
  if (hit) return hit;
  const task = fetch(`${BASE_URL}data/prices/${setId}.json`)
    .then((res) => (res.ok ? (res.json() as Promise<SetPrices>) : null))
    .catch(() => null);
  cache.set(setId, task);
  return task;
}

/** Join the price files of many sets into one book. Card keys are unique to a set. */
export function loadPriceBook(setIds: string[]): Promise<SetPrices | null> {
  const ids = [...new Set(setIds)].sort();
  const key = ids.join(",");
  const hit = bookCache.get(key);
  if (hit) return hit;
  const task = Promise.all(ids.map((id) => loadSetPrices(id))).then((rows) => {
    const merged: SetPrices = { updated: "", prices: {} };
    for (const row of rows) {
      if (!row) continue;
      if (row.updated > merged.updated) merged.updated = row.updated;
      Object.assign(merged.prices, row.prices);
    }
    return Object.keys(merged.prices).length ? merged : null;
  });
  bookCache.set(key, task);
  return task;
}

/**
 * The market price of one printing, or null when no source has one. When the
 * source has no price for this printing kind, the price of the card's cheapest
 * printing is used. Many promo and older cards are always holo, so a card with
 * one price still shows it on every printing slot. A kind saved as 0 is known
 * to have no market price and keeps a null price.
 */
export function printingPrice(prices: SetPrices | null, cardKey: string, variant: string): number | null {
  const row = prices?.prices[cardKey];
  if (!row) return null;
  if (hasOwn(row, variant)) {
    return row[variant] > 0 ? row[variant] : null;
  }
  return cardPrice(prices, cardKey);
}

/** The cheapest printing of one card, or null when it has no price. */
export function cardPrice(prices: SetPrices | null, cardKey: string): number | null {
  const row = prices?.prices[cardKey];
  if (!row) return null;
  const values = Object.values(row).filter((value) => value > 0);
  return values.length ? Math.min(...values) : null;
}

export interface FinishCost {
  /** Market price of the printings you still need. */
  missing: number;
  /** Printings you still need that have a price. */
  priced: number;
  /** Printings you still need with no price at all. */
  unpriced: number;
}

/**
 * What one card's unowned printings cost at market price. When the source lists
 * fewer priced printings than the app shows, each price is added once: a card
 * the source lists as holo only is charged once for its Normal and Reverse Holo
 * slots, not twice. A price per card is never counted twice.
 */
export function finishCost(
  prices: SetPrices | null,
  cardKey: string,
  variants: string[],
  owned: Record<string, number> | null | undefined,
): FinishCost {
  const out: FinishCost = { missing: 0, priced: 0, unpriced: 0 };
  const missing = variants.filter((variant) => (owned?.[variant] ?? 0) <= 0);
  if (!missing.length) return out;
  const row = prices?.prices[cardKey];
  if (!row) {
    out.unpriced = missing.length;
    return out;
  }
  // A kind saved as 0 is known to have no market price. It never takes the
  // price of a spare printing.
  const unpricedKinds = new Set(missing.filter((variant) => hasOwn(row, variant) && !(row[variant] > 0)));
  const fallback = missing.filter((variant) => !hasOwn(row, variant));
  out.unpriced = unpricedKinds.size;
  out.priced = missing.length - out.unpriced;
  const kinds = Object.keys(row)
    .filter((kind) => row[kind] > 0)
    .sort((a, b) => row[a] - row[b]);
  if (!kinds.length) {
    out.unpriced = missing.length;
    out.priced = 0;
    return out;
  }
  let charged = 0;
  // A printing with its own price pays that price.
  for (const variant of missing) {
    const price = row[variant];
    if (typeof price === "number" && price > 0) {
      out.missing += price;
      charged += 1;
    }
  }
  // A printing with no price of its own takes the cheapest price that no slot
  // uses yet, so one price never adds up twice for the same card.
  const spare = kinds.filter((kind) => !variants.includes(kind));
  let next = 0;
  for (const variant of fallback) {
    if (next >= spare.length) break;
    out.missing += row[spare[next]];
    next += 1;
    charged += 1;
  }
  // Every priced kind has its own slot, and only slots without a price are
  // missing: the card's cheapest price is paid once.
  if (!charged && fallback.length) out.missing += row[kinds[0]];
  return out;
}

/** "2026-10-15" as "15 Oct 2026", without a time zone surprise. */
export function priceDate(iso: string): string {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso;
  return `${Number(day)} ${months[Number(month) - 1] ?? month} ${year}`;
}

/** US dollars, for a single price or a total. */
export function money(value: number): string {
  if (value >= 100) return `$${Math.round(value).toLocaleString("en-US")}`;
  return `$${value.toFixed(2)}`;
}
