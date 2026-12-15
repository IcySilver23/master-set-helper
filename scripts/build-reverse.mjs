// Builds public/data/reverse.json: the cards that really have a reverse holo.
//
// Source: TCGCSV, a free daily copy of TCGplayer listings. A card counts as
// having a reverse holo when TCGplayer lists a Reverse Holofoil printing for
// its product. Run after a catalog update: npm run reverse
//
// The output is small: one list of card numbers for each set, holding only the
// cards with a reverse holo, plus the few cards that exist only as a reverse
// holo (such as the six reverse holofoil cards of Southern Islands).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const API = "https://tcgcsv.com/tcgplayer/3";
const CACHE = ".cache/tcgcsv";
const OUT = "public/data/reverse.json";
const WAIT = 250;
const HEADERS = {
  "User-Agent": "MasterSetHelper/1.0 (+https://github.com/IcySilver23/master-set-helper)",
  accept: "application/json",
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const tidy = (name) =>
  String(name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
const plain = (name) => String(name ?? "").replace(/^[A-Z0-9]{1,6}:\s*/, "");
const baseOf = (number) => (/[0-9]/.test(number) ? number.replace(/[a-z]+$/i, "") : number);
const SPOKEN = { impostor: "imposter" };
const words = (name) =>
  String(name ?? "")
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

// TCGplayer's name for a printing, in this app's words.
const KIND = {
  normal: "normal",
  unlimited: "normal",
  holofoil: "holofoil",
  "unlimited holofoil": "holofoil",
  foil: "holofoil",
  "reverse holofoil": "reverse",
  "reverse holo": "reverse",
  reverse: "reverse",
  "1st edition": "firstEdition",
  "1st edition holofoil": "firstEdition",
  "1st edition normal": "firstEdition",
};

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

// Raw group data is kept in .cache, so a second run needs no downloads.
async function groupData(groupId, { fresh = false } = {}) {
  mkdirSync(CACHE, { recursive: true });
  const path = `${CACHE}/${groupId}.json`;
  if (!fresh && existsSync(path)) return JSON.parse(readFileSync(path, "utf8"));
  const products = (await getJson(`/${groupId}/products`))?.results ?? [];
  await sleep(WAIT);
  const prices = (await getJson(`/${groupId}/prices`))?.results ?? [];
  await sleep(WAIT);
  const data = { products, prices };
  if (products.length || prices.length) writeFileSync(path, JSON.stringify(data));
  return data;
}

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));

// The TCGplayer set each catalog set reads. Same map as build-prices-tcgcsv.mjs.
const ALIAS = {
  base1: 604,
  basep: 1418,
  bp: 1455,
  np: 1423,
  dpp: 1421,
  hsp: 1453,
  bwp: 1407,
  xyp: 1451,
  sm1: 1863,
  mcd17: 2148,
  mcd21: 2782,
  smp: 1861,
  swshp: 2545,
  svp: 22872,
  mcd11: 1401,
  mcd12: 1427,
  mcd14: 1692,
  mcd15: 1694,
  mcd16: 3087,
  mcd18: 2364,
  mcd19: 2555,
  mcd22: 3150,
  mep: 24451,
  tk1a: 1543,
  tk1b: 1543,
  tk2a: 1542,
  tk2b: 1542,
};
const EXTRA_GROUPS = [1938, 1539];
const EXTRA_FOR_SET = { svp: [23520] };
const PRODUCT_OVERRIDE = {
  "mep-28": 681244,
  "mep-Museum": 678659,
  "base1-8": 42425,
  "xyp-XY176": 199330,
  "smp-SM219": 201943,
};
const SUBSET = ["radiantcollection", "shinyvault", "trainergallery", "galariangallery", "classiccollection"];

async function groupsList() {
  mkdirSync(CACHE, { recursive: true });
  const path = `${CACHE}/groups.json`;
  if (existsSync(path)) return JSON.parse(readFileSync(path, "utf8"));
  const data = await getJson("/groups");
  const list = data?.results ?? [];
  if (!list.length) throw new Error("The set list did not load. Try again later.");
  writeFileSync(path, JSON.stringify(list));
  return list;
}

const groups = await groupsList();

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

const productCache = new Map();
async function cachedGroup(groupId) {
  if (!productCache.has(groupId)) productCache.set(groupId, groupData(groupId));
  return productCache.get(groupId);
}

const setIdOfIndex = new Map(catalog.sets.map((set) => [set.index, set.id]));
const cardsBySet = new Map();
const cardRows = new Map();
for (const row of catalog.cards) {
  const setId = setIdOfIndex.get(row[0]);
  if (!setId) continue;
  const list = cardsBySet.get(setId) ?? [];
  list.push({ key: `${setId}-${row[1]}`, number: String(row[1]), name: String(row[2] ?? "") });
  cardsBySet.set(setId, list);
  cardRows.set(`${setId}-${row[1]}`, { rarity: String(row[5] ?? "") });
}

const reverse = {};
const report = { sets: 0, noGroup: [], noProducts: [], cardsWithReverse: 0, unmatched: [], ambiguous: [], reverseOnly: [] };
const unknownSubtypes = new Set();

for (const set of catalog.sets) {
  const setGroups = groupsOf(set);
  if (!setGroups.length) {
    report.noGroup.push(set.id);
    continue;
  }
  report.sets += 1;

  const products = [];
  const prices = [];
  for (const group of setGroups) {
    const data = await cachedGroup(group.groupId);
    products.push(...data.products);
    prices.push(...data.prices);
  }
  const extraIds = new Set();
  for (const groupId of [...EXTRA_GROUPS, ...(EXTRA_FOR_SET[set.id] ?? [])]) {
    if (!groups.some((group) => group.groupId === groupId)) continue;
    const data = await cachedGroup(groupId);
    for (const product of data.products) extraIds.add(product.productId);
    products.push(...data.products);
    prices.push(...data.prices);
  }
  if (!products.length) {
    report.noProducts.push(set.id);
    continue;
  }

  // "TG01" and "001" lose their pad zeros, so product and card numbers agree.
  const normNumber = (value) => String(value).trim().replace(/^([A-Za-z]*?)0+(?=\d)/, "$1");
  const cardsByBase = new Map();
  for (const card of cardsBySet.get(set.id) ?? []) {
    const base = baseOf(normNumber(card.number));
    const list = cardsByBase.get(base) ?? [];
    list.push(card);
    cardsByBase.set(base, list);
  }
  for (const list of cardsByBase.values()) {
    list.sort((a, b) => a.number.length - b.number.length || a.number.localeCompare(b.number));
  }

  // Which printings TCGplayer lists for each product, whether priced or not.
  const kindsByProduct = new Map();
  for (const price of prices) {
    const name = String(price.subTypeName ?? "");
    const kind = KIND[name.toLowerCase()];
    if (!kind && name) unknownSubtypes.add(name);
    if (!kind) continue;
    const list = kindsByProduct.get(price.productId) ?? new Set();
    list.add(kind);
    kindsByProduct.set(price.productId, list);
  }

  const hasReverse = new Set();
  const matched = new Set();
  const kindsByCard = new Map();
  const productById = new Map();
  for (const product of products) {
    const raw = (product.extendedData ?? []).find((entry) => entry.name === "Number")?.value;
    if (!raw) continue;
    productById.set(product.productId, product);
    const extra = extraIds.has(product.productId);
    if (extra) {
      const side = String(raw).split("/")[1]?.trim() ?? "";
      const size = /^[A-Za-z]*\d+$/.test(side) ? Number(side.replace(/\D/g, "")) : 0;
      if (size && size !== set.printed && size !== set.total) continue;
    }
    const number = normNumber(String(raw).split("/")[0]);
    const candidates = cardsByBase.get(baseOf(number)) ?? [];
    if (!candidates.length) continue;
    const wanted = tidy(product.name);
    const named = candidates.filter(
      (card) => wanted.includes(tidy(card.name)) || sameName(product.name, card.name),
    );
    // Take the card with the same letter suffix ("111a" before "111"). Name
    // spellings differ between the sources, so a single card of that number
    // still matches when no name fits.
    const exact = named.find((card) => normNumber(card.number).toLowerCase() === number.toLowerCase());
    const card = exact ?? named[0] ?? (!extra && candidates.length === 1 ? candidates[0] : null);
    if (!card) {
      if (!extra) report.ambiguous.push(`${product.name} (${raw})`);
      continue;
    }
    matched.add(card.key);
    const kinds = kindsByCard.get(card.key) ?? new Set();
    for (const kind of kindsByProduct.get(product.productId) ?? []) kinds.add(kind);
    kindsByCard.set(card.key, kinds);
    if (kinds.has("reverse")) hasReverse.add(card.key);
  }

  // Pinned products keep their own printing list.
  for (const [key, id] of Object.entries(PRODUCT_OVERRIDE)) {
    if (!key.startsWith(`${set.id}-`) || !productById.has(id)) continue;
    const kinds = kindsByCard.get(key) ?? new Set();
    for (const kind of kindsByProduct.get(id) ?? []) kinds.add(kind);
    kindsByCard.set(key, kinds);
    if (kinds.has("reverse")) hasReverse.add(key);
    matched.add(key);
  }

  const numbers = [];
  for (const card of cardsBySet.get(set.id) ?? []) {
    const row = cardRows.get(card.key);
    if (hasReverse.has(card.key)) {
      numbers.push(card.number);
      const kinds = kindsByCard.get(card.key);
      if (kinds && !kinds.has("normal") && !kinds.has("holofoil") && !kinds.has("firstEdition")) {
        report.reverseOnly.push(card.key);
      }
    } else if (!matched.has(card.key)) report.unmatched.push(`${card.key}:${row?.rarity ?? "?"}`);
  }
  if (numbers.length) reverse[set.id] = numbers;
  report.cardsWithReverse += numbers.length;
}

const today = new Date().toISOString().slice(0, 10);
mkdirSync("public/data", { recursive: true });
writeFileSync(OUT, JSON.stringify({ updated: today, sets: reverse, onlyReverse: report.reverseOnly }));

console.log(`reverse.json: ${report.cardsWithReverse} cards in ${Object.keys(reverse).length} sets`);
if (report.noGroup.length) console.log(`sets with no TCGplayer group: ${report.noGroup.join(" ")}`);
if (report.noProducts.length) console.log(`sets with no products: ${report.noProducts.join(" ")}`);
console.log(`cards with no matched product: ${report.unmatched.length}`);
if (report.unmatched.length) console.log(`  ${report.unmatched.slice(0, 400).join(" ")}`);
console.log(`cards with only a reverse holo printing: ${report.reverseOnly.length}`);
if (report.reverseOnly.length) console.log(`  ${report.reverseOnly.join(" ")}`);
console.log(`products with an unclear card: ${report.ambiguous.length}`);
if (report.ambiguous.length) console.log(`  ${report.ambiguous.slice(0, 40).join(" ; ")}`);
if (unknownSubtypes.size) console.log(`unmapped printing names: ${[...unknownSubtypes].join(", ")}`);
