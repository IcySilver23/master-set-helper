// Prices from TCGCSV, a free daily copy of TCGplayer prices. No key, no daily
// limit. It fills the sets the other two sources cannot price.
// Run: npm run prices:csv                 (every set without prices)
//      npm run prices:csv -- all          (every set again, for a fresh date)
//      npm run prices:csv -- me6 me55     (only these sets)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  PRINTING_EXTRAS,
  eraHoloKind,
  pinnedPrintingsForSet,
  priceKind,
  specialPrinting,
} from "./printing-kinds.mjs";

const API = "https://tcgcsv.com/tcgplayer/3";
const OUT = "public/data/prices";
// A small file per set with just the TCGplayer product number of each card.
const LINKS = "public/data/links";
const WAIT = 250;

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const cents = (value) => Math.round(value * 100) / 100;
// Lower case, no accents, letters and digits only, so "Pokémon" matches
// "Pokemon" from the other side.
const tidy = (name) =>
  String(name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
const plain = (name) => String(name ?? "").replace(/^[A-Z0-9]{1,6}:\s*/, "");

// TCGplayer shortens some names ("Fairy Charm G" for "Fairy Charm Grass").
// Each word of the shorter name must start the matching word of the longer
// one, and the longer name may only add words at the end.
// The number without its letter suffix ("111a" gives "111"). A number that
// has no digit keeps its letters ("R" is the card number here).
const baseOf = (number) => (/[0-9]/.test(number) ? number.replace(/[a-z]+$/i, "") : number);
// Promo numbers such as "SWSH006" and "SWSH6" must meet under the same key.
const normNumber = (value) => String(value ?? "").trim().replace(/^([A-Za-z]*?)0+(?=\d)/, "$1");

// A few names differ by one letter between the two sources.
const SPOKEN = { impostor: "imposter" };

const words = (name) =>
  String(name ?? "")
    // TCGplayer puts the number at the end of some names: "Boss's Orders - 172/193".
    .replace(/\s*[-–]\s*[A-Za-z]*\d+(\s*\/\s*\d+)?\s*$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((word) => SPOKEN[word] ?? word);

function sameName(productName, cardName) {
  const short = words(productName);
  const long = words(cardName);
  if (!short.length || !long.length || short.length > long.length) return false;
  return short.every((word, i) => long[i].startsWith(word));
}

// TCGCSV blocks plain script agents, and asks for one sync a day.
const HEADERS = { "User-Agent": "MasterSetHelper/1.0 (+https://github.com/IcySilver23/master-set-helper)" };

async function getJson(path, tries = 4) {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const res = await fetch(`${API}${path}`, { headers: HEADERS });
      if (res.ok) return await res.json();
      if (res.status < 500) return null;
    } catch {
      // Network hiccup. Try again.
    }
    await sleep(1200 * (attempt + 1));
  }
  return null;
}

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));
const args = process.argv.slice(2);
const every = args.includes("all");
const only = args.filter((arg) => arg !== "all");

const setIdOfIndex = new Map(catalog.sets.map((set) => [set.index, set.id]));
const known = new Map();
// Card key to a tidy card name, so a same-number product in another half of a
// shared group cannot take the spot.
const nameByKey = new Map();
// The card name as printed, for the word by word name check.
const rawNameByKey = new Map();
// The rarity, for the era Holo pattern table.
const rarityByKey = new Map();
for (const row of catalog.cards) {
  const setId = setIdOfIndex.get(row[0]);
  if (!setId) continue;
  if (!known.has(setId)) known.set(setId, new Set());
  const key = `${setId}-${row[1]}`;
  known.get(setId).add(key);
  nameByKey.set(key, tidy(row[2]));
  rawNameByKey.set(key, String(row[2] ?? ""));
  rarityByKey.set(key, String(row[5] ?? ""));
}

// Cards whose TCGplayer product sits outside their set's group, or whose group
// number points at the wrong printing. TCGdex gives the product id of these
// two; the others share a number with another card or with a stamped version.
const PRODUCT_OVERRIDE = {
  "mep-28": 681244, // Celebratory Fanfare, the regular promo, not the Asia Championship print
  "mep-Museum": 678659, // Pikachu at the Museum, kept under Jumbo Cards on TCGplayer
  "base1-8": 42425, // Machamp 8/102, kept under Deck Exclusives on TCGplayer
  "xyp-XY176": 199330, // Champions Festival 2016, the plain card, not a stamped version
  "smp-SM219": 201943, // Entei SM219, the regular Prerelease card, not the Staff print
};

// TCGplayer keeps the lettered alternate art cards and the league and
// championship promos in their own groups. A product there can only take a
// card of this set with the same number and name, and the same set size when
// the product number carries one ("098a/122").
const EXTRA_GROUPS = [1938, 1539, 1840, 2289];
// The SVP promos 105 to 113 came in the Battle Academy 2024 decks. Base Set
// (Shadowless) is its own TCGplayer group.
const EXTRA_FOR_SET = { svp: [23520], base1: [1663] };

async function productDetails(id) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(`https://mp-search-api.tcgplayer.com/v1/product/${id}/details`, {
        headers: { accept: "application/json", "User-Agent": HEADERS["User-Agent"] },
      });
      if (res.ok) return await res.json();
      if (res.status < 500) return null;
    } catch {
      // Network hiccup. Try again.
    }
    await sleep(800 * (attempt + 1));
  }
  return null;
}

// The price of one product, from TCGplayer's own product record. It serves the
// few cards that TCGCSV does not list.
async function productPrice(id) {
  const data = await productDetails(id);
  const value = data ? (data.marketPrice ?? data.medianPrice ?? data.lowestPrice) : null;
  return typeof value === "number" && value > 0 ? cents(value) : null;
}

// Only a real market price, for a product whose page shows no price yet.
async function productMarketPrice(id) {
  const data = await productDetails(id);
  const value = data ? (data.marketPrice ?? data.medianPrice) : null;
  return typeof value === "number" && value > 0 ? cents(value) : null;
}

// The groups that hold products of many sets. Read once per run.
const extraStore = new Map();
async function extraGroup(groupId) {
  const hit = extraStore.get(groupId);
  if (hit) return hit;
  const products = (await getJson(`/${groupId}/products`))?.results ?? [];
  await sleep(WAIT);
  const prices = (await getJson(`/${groupId}/prices`))?.results ?? [];
  await sleep(WAIT);
  const group = { products, prices };
  extraStore.set(groupId, group);
  return group;
}

// TCGplayer sells a small set inside a set as its own group, with the main
// name first and a word such as "Radiant Collection" after it. Only these
// words mark a second half of the same set.
const SUBSET = ["radiantcollection", "shinyvault", "trainergallery", "galariangallery", "classiccollection"];

const ALIAS = {
  base1: 604, // Base Set, not the shadowless print run
  basep: 1418, // WoTC Promo
  bp: 1455, // Best of Promos
  np: 1423, // Nintendo Promos
  dpp: 1421, // Diamond and Pearl Promos
  hsp: 1453, // HGSS Promos
  bwp: 1407, // Black and White Promos
  xyp: 1451, // XY Promos
  sm1: 1863, // SM Base Set
  mcd17: 2148,
  mcd21: 2782, // McDonald's 25th Anniversary Promos
  smp: 1861, // SM Promos
  swshp: 2545, // SWSH: Sword & Shield Promo Cards
  svp: 22872, // SV: Scarlet & Violet Promo Cards
  mcd11: 1401,
  mcd12: 1427,
  mcd14: 1692,
  mcd15: 1694,
  mcd16: 3087,
  mcd18: 2364,
  mcd19: 2555,
  mcd22: 3150,
  mep: 24451, // ME: Mega Evolution Promo
  tk1a: 1543,
  tk1b: 1543,
  tk2a: 1542,
  tk2b: 1542,
};

const needs = catalog.sets.filter((set) => {
  if (every) return true;
  if (only.length) return only.includes(set.id);
  const path = `${OUT}/${set.id}.json`;
  if (!existsSync(path)) return true;
  return Object.keys(JSON.parse(readFileSync(path, "utf8")).prices ?? {}).length === 0;
});

const groups = (await getJson("/groups"))?.results ?? [];
if (!groups.length) {
  console.error("The set list did not load. Try again later.");
  process.exit(1);
}

// "EX Hidden Legends" is "Hidden Legends" here, and "ME06: Delta Reign" is
// "Delta Reign". Try a few spellings of every name.
const spellings = (name) => {
  const base = tidy(plain(name));
  return new Set([base, base.replace(/^(ex|me\d{0,2})/, "")]);
};

const byName = new Map();
for (const group of groups) {
  for (const key of spellings(group.name)) {
    if (key && !byName.has(key)) byName.set(key, group);
  }
}

function groupOf(set) {
  if (ALIAS[set.id]) return groups.find((group) => group.groupId === ALIAS[set.id]) ?? null;
  for (const key of spellings(set.name)) {
    const hit = byName.get(key);
    if (hit) return hit;
  }
  // TCGplayer adds a code in front ("SM - Guardians Rising") or "Base Set"
  // after ("Sword & Shield Base Set"). Take the nearest set with such a name.
  const keysOf = (name) => {
    const withSuffix = tidy(name);
    const withoutSuffix = tidy(String(name ?? "").replace(/\s*base set$/i, ""));
    return [withSuffix, withoutSuffix, withSuffix.replace(/and/g, ""), withoutSuffix.replace(/and/g, "")].filter(Boolean);
  };
  const want = keysOf(set.name);
  const day = Date.parse(set.released);
  let best = null;
  let bestGap = Infinity;
  for (const group of groups) {
    const gap = Math.abs(Date.parse(group.publishedOn) - day);
    if (gap >= bestGap || gap > 500 * 864e5) continue;
    const hit = keysOf(group.name).some((name) =>
      want.some(
        (key) =>
          name.length >= 2 &&
          key.length >= 2 &&
          (name.endsWith(key) || key.endsWith(name) || name.startsWith(key) || key.startsWith(name)),
      ),
    );
    if (!hit) continue;
    best = group;
    bestGap = gap;
  }
  return best;
}

// The main group and every subset group of this set, main group first.
function groupsOf(set) {
  const main = groupOf(set);
  if (!main) return [];
  const base = tidy(main.name);
  const more = groups.filter((group) => {
    if (group.groupId === main.groupId) return false;
    const name = tidy(group.name);
    if (!name.startsWith(base) || name.length <= base.length) return false;
    const rest = name.slice(base.length);
    return SUBSET.some((word) => rest.startsWith(word));
  });
  return [main, ...more];
}

// `-- list` shows which TCGplayer set each set will read, and writes nothing.
if (args.includes("list")) {
  for (const set of catalog.sets) {
    const found = groupsOf(set);
    const names = found.map((group) => `${group.groupId} ${group.name}`).join(" + ");
    console.log(`${set.id.padEnd(8)} ${set.name.padEnd(38)} -> ${names || "(no TCGplayer set)"}`);
  }
  process.exit(0);
}

if (!needs.length) {
  console.log("Every set already has prices.");
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });
mkdirSync(LINKS, { recursive: true });
const today = new Date().toISOString().slice(0, 10);
let filled = 0;

for (const set of needs) {
  const setGroups = groupsOf(set);
  if (!setGroups.length) {
    console.log(`? ${set.id} ${set.name}: TCGplayer has no set with that name`);
    continue;
  }

  // The main group first, then every subset group, then the extra groups, so a
  // card takes the page from its own set before a subset or an extra group.
  const products = [];
  const prices = [];
  for (const group of setGroups) {
    products.push(...((await getJson(`/${group.groupId}/products`))?.results ?? []));
    await sleep(WAIT);
    prices.push(...((await getJson(`/${group.groupId}/prices`))?.results ?? []));
    await sleep(WAIT);
  }
  const extraIds = new Set();
  for (const groupId of [...EXTRA_GROUPS, ...(EXTRA_FOR_SET[set.id] ?? [])]) {
    const extra = await extraGroup(groupId);
    for (const product of extra.products) extraIds.add(product.productId);
    products.push(...extra.products);
    prices.push(...extra.prices);
  }

  // Extra printings from other groups, read by product ID so only the named
  // printing is priced and the card's main product link does not change.
  const pinnedPrintings = [];
  for (const entry of pinnedPrintingsForSet(set.id)) {
    const group = await extraGroup(entry.groupId);
    const product = group.products.find((item) => item.productId === entry.productId);
    if (!product) {
      console.log(`? ${set.id}: pinned product ${entry.productId} (${entry.kind}) not found in group ${entry.groupId}`);
      continue;
    }
    pinnedPrintings.push({ ...entry, priceRows: group.prices.filter((price) => price.productId === entry.productId) });
  }

  // Cards of this set, grouped by the number without its letter ("111" and
  // "111a" share "111"). The plain number comes first, so it takes the first
  // product of that number.
  const cardsByBase = new Map();
  for (const key of known.get(set.id) ?? []) {
    const number = key.slice(set.id.length + 1);
    const base = baseOf(normNumber(number));
    const list = cardsByBase.get(base) ?? [];
    list.push({ key, number, name: rawNameByKey.get(key) ?? "" });
    cardsByBase.set(base, list);
  }
  for (const list of cardsByBase.values()) {
    list.sort((a, b) => a.number.length - b.number.length || a.number.localeCompare(b.number));
  }

  // A number can hold more than one product when TCGplayer adds a letter
  // ("074a" and "074b"). Such a number is not clear enough to pick a card.
  const productsPerBase = new Map();
  for (const product of products) {
    const raw = (product.extendedData ?? []).find((entry) => entry.name === "Number")?.value;
    if (!raw) continue;
    const base = baseOf(normNumber(String(raw).split("/")[0]));
    productsPerBase.set(base, (productsPerBase.get(base) ?? 0) + 1);
  }

  const used = new Set();
  // Cards that only an extra group has linked so far. Several products there
  // can hold the same card, such as the stamped versions of a league promo;
  // the price is then the cheapest of them.
  const fromExtra = new Set();
  const numberByProduct = new Map();
  // A plain copy of the card comes first, then a special printing, then a
  // staff copy, then a Pokemon Center Exclusive copy. The link never points
  // at a staff or store-only page when the regular printing is present.
  const centerExclusive = /pok[eé]mon\s+center\s+exclusive/i;
  const linkRank = (product) => {
    const name = String(product.name ?? "");
    let rank = specialPrinting(name) ? 10 : 0;
    if (/staff/i.test(name)) rank += 50;
    if (centerExclusive.test(name)) rank += 500;
    return rank;
  };
  const ordered = products.slice().sort((a, b) => linkRank(a) - linkRank(b));
  for (const product of ordered) {
    const raw = (product.extendedData ?? []).find((entry) => entry.name === "Number")?.value;
    if (!raw) continue;
    const extra = extraIds.has(product.productId);
    if (extra) {
      const side = String(raw).split("/")[1]?.trim() ?? "";
      const size = /^[A-Za-z]*\d+$/.test(side) ? Number(side.replace(/\D/g, "")) : 0;
      if (size && size !== set.printed && size !== set.total) continue;
    }
    // TCGplayer pads numbers after a letter ("H09/32" for "H9") and keeps
    // the print run after a slash ("RC5/RC32" for "RC5").
    const number = normNumber(String(raw).split("/")[0]);
    const base = baseOf(number);
    const typed = /[0-9]/.test(number) && /[a-z]+$/i.test(number);
    // A lettered product number may only take a card with the same letter, or
    // the plain number when that number has a single product.
    const free = (cardsByBase.get(base) ?? []).filter((card) => {
      if (used.has(card.key) && !(extra && fromExtra.has(card.key))) return false;
      if (!typed) return true;
      if (card.number.replace(/^\D*/, "") === number.replace(/^\D*/, "")) return true;
      return productsPerBase.get(base) === 1 && !/[a-z]+$/i.test(card.number);
    });
    if (!free.length) continue;
    // The full name first, then a shortened name such as "Fairy Charm G".
    const wanted = tidy(product.name);
    const card =
      free.find((entry) => entry.name && wanted.includes(tidy(entry.name))) ??
      free.find((entry) => entry.name && sameName(product.name, entry.name));
    if (!card) continue;
    used.add(card.key);
    if (extra) fromExtra.add(card.key);
    numberByProduct.set(product.productId, { key: card.key, id: product.productId });
  }

  const links = {};
  for (const hit of numberByProduct.values()) {
    if (hit.id && links[hit.key] === undefined) links[hit.key] = hit.id;
  }
  // A pinned product wins over the one the group number gave.
  const pinned = Object.entries(PRODUCT_OVERRIDE).filter(([key]) => known.get(set.id)?.has(key));
  for (const [key, id] of pinned) links[key] = id;

  // Every product that can hold one of this set's cards, not only the first
  // one per card. This lets each printing keep its own market price: a Cosmos
  // Holo, a staff stamp and a Pokemon Center copy can all sit beside the base
  // card.
  const productById = new Map(products.map((product) => [product.productId, product]));
  const pricesByProduct = new Map();
  for (const price of prices) {
    const list = pricesByProduct.get(price.productId) ?? [];
    list.push(price);
    pricesByProduct.set(price.productId, list);
  }
  const allCards = [...(known.get(set.id) ?? [])].map((key) => {
    const number = key.slice(set.id.length + 1);
    return { key, number, name: rawNameByKey.get(key) ?? "", rarity: rarityByKey.get(key) ?? "" };
  });
  const cardByKey = new Map(allCards.map((card) => [card.key, card]));
  const cardsByNumberBase = new Map();
  for (const card of allCards) {
    const base = baseOf(normNumber(card.number));
    const list = cardsByNumberBase.get(base) ?? [];
    list.push(card);
    cardsByNumberBase.set(base, list);
  }
  for (const list of cardsByNumberBase.values()) {
    list.sort((a, b) => a.number.length - b.number.length || a.number.localeCompare(b.number));
  }

  function cardForProduct(product) {
    const raw = (product.extendedData ?? []).find((entry) => entry.name === "Number")?.value;
    if (!raw) return null;
    const extra = extraIds.has(product.productId);
    if (extra) {
      const side = String(raw).split("/")[1]?.trim() ?? "";
      const size = /^[A-Za-z]*\d+$/.test(side) ? Number(side.replace(/\D/g, "")) : 0;
      if (size && size !== set.printed && size !== set.total) return null;
    }
    const number = normNumber(String(raw).split("/")[0]);
    const candidates = cardsByNumberBase.get(baseOf(number)) ?? [];
    if (!candidates.length) return null;
    const wanted = tidy(product.name);
    const named = candidates.filter(
      (card) => (card.name && wanted.includes(tidy(card.name))) || sameName(product.name, card.name),
    );
    const exact = named.find((card) => normNumber(card.number).toLowerCase() === number.toLowerCase());
    return exact ?? named[0] ?? (!extra && candidates.length === 1 ? candidates[0] : null);
  }

  const rows = {};
  const addPrice = (cardKey, kind, value) => {
    if (!kind || typeof value !== "number" || value <= 0) return;
    if (!rows[cardKey]) rows[cardKey] = {};
    const price = cents(value);
    if (rows[cardKey][kind] === undefined || price < rows[cardKey][kind]) rows[cardKey][kind] = price;
  };
  const shadowlessKind = (subTypeName) => {
    const name = String(subTypeName ?? "").trim().toLowerCase();
    if (name.startsWith("1st edition")) return "firstEdition";
    if (name === "normal" || name.startsWith("unlimited")) return "shadowless";
    return null;
  };
  for (const product of products) {
    const card = cardForProduct(product);
    if (!card) continue;
    for (const price of pricesByProduct.get(product.productId) ?? []) {
      const value = price.marketPrice ?? price.midPrice;
      const rawKind =
        product.groupId === 1663
          ? shadowlessKind(price.subTypeName)
          : priceKind(product.name, price.subTypeName);
      // The era table turns the TCGplayer "Holofoil" finish into Cosmos Holo,
      // Cracked Ice, or null for a card with no holo printing.
      const kind = rawKind === "holofoil" ? eraHoloKind(set, card, rawKind) : rawKind;
      addPrice(card.key, kind, value);
    }
  }
  for (const [key, id] of pinned) {
    const product = productById.get(id);
    if (!product) continue;
    const pinnedCard = cardByKey.get(key);
    for (const price of pricesByProduct.get(id) ?? []) {
      const value = price.marketPrice ?? price.midPrice;
      const rawKind = priceKind(product.name, price.subTypeName);
      const kind =
        rawKind === "holofoil" && pinnedCard ? eraHoloKind(set, pinnedCard, rawKind) : rawKind;
      addPrice(key, kind, value);
    }
  }

  // Each pinned printing gets its own market price. A product with no row in
  // TCGCSV falls back to TCGplayer's product record. If that cannot be read,
  // the saved price is kept below, or 0 marks the slot as unpriced so another
  // printing's price is not shown in its place.
  for (const entry of pinnedPrintings) {
    let priced = false;
    for (const price of entry.priceRows) {
      const value = price.marketPrice ?? price.midPrice;
      if (typeof value !== "number" || value <= 0) continue;
      addPrice(entry.key, entry.kind, value);
      priced = true;
    }
    if (!priced) {
      const value = await productMarketPrice(entry.productId);
      if (value !== null) addPrice(entry.key, entry.kind, value);
      await sleep(WAIT);
    }
  }
  // Printings TCGplayer does not list have no market price. Keep a 0 slot so
  // the site shows no price for them rather than the base card's price.
  for (const [key, kinds] of Object.entries(PRINTING_EXTRAS)) {
    if (!key.startsWith(`${set.id}-`)) continue;
    for (const kind of kinds) {
      rows[key] ??= {};
      rows[key][kind] = 0;
    }
  }

  // A card whose TCGplayer page has a market price but no row in TCGCSV still
  // gets that price from its own product record. A pinned card skips this and
  // takes the price of its pinned product.
  const pinnedKeys = new Set(pinned.map(([key]) => key));
  for (const hit of numberByProduct.values()) {
    if (rows[hit.key] || pinnedKeys.has(hit.key)) continue;
    const value = await productMarketPrice(hit.id);
    if (value !== null) rows[hit.key] = { promo: value };
    await sleep(WAIT);
  }

  // A pinned product that sits in no group still has a price of its own.
  for (const [key, id] of pinned) {
    if (rows[key]) continue;
    const value = await productPrice(id);
    if (value) rows[key] = { promo: value };
    await sleep(WAIT);
  }

  const path = `${OUT}/${set.id}.json`;
  const before = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { prices: {} };
  // A pinned group or product can be missing when TCGCSV has a bad day. Keep
  // the last saved price for that printing so its slot stays priced by itself
  // and never falls back to another printing's price.
  for (const { key, kind } of pinnedPrintingsForSet(set.id)) {
    rows[key] ??= {};
    if (kind in rows[key]) continue;
    const old = before.prices?.[key]?.[kind];
    rows[key][kind] = typeof old === "number" ? old : 0;
  }
  writeFileSync(path, JSON.stringify({ updated: today, prices: { ...before.prices, ...rows } }));

  // The TCGplayer product of each card, so a tap goes straight to the card.
  const linkPath = `${LINKS}/${set.id}.json`;
  const beforeLinks = existsSync(linkPath) ? JSON.parse(readFileSync(linkPath, "utf8")) : {};
  writeFileSync(linkPath, JSON.stringify({ ...beforeLinks, ...links }));
  filled += 1;
  const where = setGroups.map((group) => group.name).join(" + ");
  console.log(`${set.id.padEnd(8)} ${set.name}: ${Object.keys(rows).length} cards priced (${where})`);
  await sleep(WAIT);
}

const missing = catalog.sets.filter((set) => {
  const path = `${OUT}/${set.id}.json`;
  return !existsSync(path) || Object.keys(JSON.parse(readFileSync(path, "utf8")).prices ?? {}).length === 0;
});
console.log(`done: ${filled} sets filled this run, ${catalog.sets.length - missing.length} sets with prices, ${missing.length} without`);
if (missing.length) console.log(`still without: ${missing.map((set) => set.id).join(" ")}`);
