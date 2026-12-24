// Market prices from TCGplayer, saved by scripts/build-prices-tcgcsv.mjs as one
// file per set. A separate small file keeps recorded sold prices from eBay for
// printings TCGplayer does not list; the two sources stay apart. Prices are a
// guide, not an offer.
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

/** One recorded sale of a printing from another site, in US dollars. */
export interface SoldPrice {
  /** The sale price in US dollars. */
  price: number;
  /** The site where the card sold, such as "eBay". */
  source: string;
  /** The day of the sale, "2026-09-26". */
  sold: string;
  /** Where the number comes from, for the tooltip. */
  note?: string;
}

/** Sold prices from other sites. They never join the TCGplayer price files. */
export interface SoldPrices {
  /** Name of the source, such as "eBay sold listings". */
  source: string;
  /** Card key ("sv2-71") to printing kind to the recorded sale. */
  prices: Record<string, Record<string, SoldPrice>>;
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
let soldCache: Promise<SoldPrices | null> | null = null;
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

/** Load the recorded sold prices from other sites. One file covers every set. */
export function loadSoldPrices(): Promise<SoldPrices | null> {
  if (!soldCache) {
    soldCache = fetch(`${BASE_URL}data/sold-prices.json`)
      .then((res) => (res.ok ? (res.json() as Promise<SoldPrices>) : null))
      .catch(() => null);
  }
  return soldCache;
}

/**
 * The market price of one printing, or null when no source has one. A kind
 * saved as 0 is known to have no market price and keeps a null price. When
 * cardVariants is given and the price row has a price for any real printing of
 * the card, a printing with no key of its own stays null and never shows
 * another printing's price. Rows with no key that matches a real printing are
 * older single-price rows; those keep the card's cheapest price for each slot.
 */
export function printingPrice(
  prices: SetPrices | null,
  cardKey: string,
  variant: string,
  cardVariants?: string[],
): number | null {
  const row = prices?.prices[cardKey];
  if (!row) return null;
  if (hasOwn(row, variant)) {
    return row[variant] > 0 ? row[variant] : null;
  }
  if (cardVariants?.some((kind) => hasOwn(row, kind))) return null;
  return cardPrice(prices, cardKey);
}

/** The cheapest printing of one card, or null when it has no price. */
export function cardPrice(prices: SetPrices | null, cardKey: string): number | null {
  const row = prices?.prices[cardKey];
  if (!row) return null;
  const values = Object.values(row).filter((value) => value > 0);
  return values.length ? Math.min(...values) : null;
}

/** The recorded sold price of one printing from another site, or null. */
export function soldPrice(prices: SoldPrices | null, cardKey: string, variant: string): SoldPrice | null {
  const entry = prices?.prices[cardKey]?.[variant];
  if (!entry || typeof entry.price !== "number" || !(entry.price > 0)) return null;
  return entry;
}

export interface FinishCost {
  /** Market price of the printings you still need. */
  missing: number;
  /** Printings you still need that have a price. */
  priced: number;
  /** Printings you still need with no price at all. */
  unpriced: number;
  /** Printings you still need priced from a recorded sale, not TCGplayer. */
  sold: number;
}

/**
 * What one card's unowned printings cost at market price. A kind saved as 0 has
 * no TCGplayer price; when a sold price is given for it from another site, that
 * price is used and counted in sold. When the source lists fewer priced
 * printings than the app shows, each price is added once: a card the source
 * lists as holo only is charged once for its Normal and Reverse Holo slots, not
 * twice. A price per card is never counted twice. When cardVariants is given
 * and the row has a price for a real printing of the card, a missing printing
 * key stays unpriced (or uses its recorded sold price) and never takes a spare
 * printing's price.
 */
export function finishCost(
  prices: SetPrices | null,
  cardKey: string,
  variants: string[],
  owned: Record<string, number> | null | undefined,
  sold: SoldPrices | null = null,
  cardVariants?: string[],
): FinishCost {
  const out: FinishCost = { missing: 0, priced: 0, unpriced: 0, sold: 0 };
  const missing = variants.filter((variant) => (owned?.[variant] ?? 0) <= 0);
  if (!missing.length) return out;
  const row = prices?.prices[cardKey];
  if (!row) {
    out.unpriced = missing.length;
    return out;
  }
  // A row with a key for any real printing of the card lists separate prices
  // per printing. A slot with no key of its own must not take a spare price.
  const perPrinting = !!cardVariants?.some((kind) => hasOwn(row, kind));
  // A kind saved as 0 is known to have no TCGplayer market price. It can take a
  // recorded sold price from another site; without one it stays unpriced and
  // never takes the price of a spare printing.
  const fallback: string[] = [];
  let charged = 0;
  for (const variant of missing) {
    if (!hasOwn(row, variant)) {
      if (perPrinting) {
        const other = soldPrice(sold, cardKey, variant);
        if (other) {
          out.missing += other.price;
          out.sold += 1;
        } else {
          out.unpriced += 1;
        }
      } else {
        fallback.push(variant);
      }
      continue;
    }
    const price = row[variant];
    if (price > 0) {
      out.missing += price;
      charged += 1;
      continue;
    }
    const other = soldPrice(sold, cardKey, variant);
    if (other) {
      out.missing += other.price;
      out.sold += 1;
      charged += 1;
    } else {
      out.unpriced += 1;
    }
  }
  if (perPrinting) {
    out.priced = missing.length - out.unpriced;
    return out;
  }
  const kinds = Object.keys(row)
    .filter((kind) => row[kind] > 0)
    .sort((a, b) => row[a] - row[b]);
  if (!kinds.length) {
    // No TCGplayer price at all: a slot with a recorded sale uses it, as the
    // card sheet shows it. The rest stay unpriced.
    for (const variant of fallback) {
      const other = soldPrice(sold, cardKey, variant);
      if (other) {
        out.missing += other.price;
        out.sold += 1;
      } else {
        out.unpriced += 1;
      }
    }
    out.priced = missing.length - out.unpriced;
    return out;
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
  out.priced = missing.length - out.unpriced;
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
