// Prices from TCGCSV, a free daily copy of TCGplayer prices. No key, no daily
// limit. It fills the sets the other two sources cannot price.
// Run: npm run prices:csv                 (every set without prices)
//      npm run prices:csv -- me6 me55     (only these sets)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const API = "https://tcgcsv.com/tcgplayer/3";
const OUT = "public/data/prices";
const WAIT = 250;

// TCGplayer's name for a printing, in this app's words.
const KIND = {
  normal: "normal",
  unlimited: "normal",
  holofoil: "holofoil",
  "unlimited holofoil": "holofoil",
  foil: "holofoil",
  "reverse holofoil": "reverse",
  reverse: "reverse",
  "1st edition": "firstEdition",
  "1st edition holofoil": "firstEdition",
  "1st edition normal": "firstEdition",
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const cents = (value) => Math.round(value * 100) / 100;
// Lower case, no accents, letters and digits only, so "Pokémon" matches
// "Pokemon" from the other side.
const tidy = (name) =>
  String(name ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const plain = (name) => String(name ?? "").replace(/^[A-Z0-9]{1,6}:\s*/, "");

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
const only = process.argv.slice(2);

const setIdOfIndex = new Map(catalog.sets.map((set) => [set.index, set.id]));
const known = new Map();
// Card key to a tidy card name, so a same-number product in another half of a
// shared group cannot take the spot.
const nameByKey = new Map();
for (const row of catalog.cards) {
  const setId = setIdOfIndex.get(row[0]);
  if (!setId) continue;
  if (!known.has(setId)) known.set(setId, new Set());
  const key = `${setId}-${row[1]}`;
  known.get(setId).add(key);
  nameByKey.set(key, tidy(row[2]));
}

// TCGplayer sells these sets under another name, or two halves as one group.
const ALIAS = {
  tk1a: 1543,
  tk1b: 1543,
  tk2a: 1542,
  tk2b: 1542,
  mcd15: 1694,
  mcd16: 3087,
  mcd18: 2364,
};

const needs = catalog.sets.filter((set) => {
  if (only.length) return only.includes(set.id);
  const path = `${OUT}/${set.id}.json`;
  if (!existsSync(path)) return true;
  return Object.keys(JSON.parse(readFileSync(path, "utf8")).prices ?? {}).length === 0;
});

if (!needs.length) {
  console.log("Every set already has prices.");
  process.exit(0);
}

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
  // A set with another name still shares its release day and size.
  return (
    groups.find(
      (group) =>
        String(group.publishedOn ?? "").slice(0, 10) === set.released &&
        Math.abs(Number(group.name?.match(/\d+/)?.[0] ?? 0) - set.total) <= 3,
    ) ?? null
  );
}

mkdirSync(OUT, { recursive: true });
const today = new Date().toISOString().slice(0, 10);
let filled = 0;

for (const set of needs) {
  const group = groupOf(set);
  if (!group) {
    console.log(`? ${set.id} ${set.name}: TCGplayer has no set with that name`);
    continue;
  }

  const products = (await getJson(`/${group.groupId}/products`))?.results ?? [];
  await sleep(WAIT);
  const prices = (await getJson(`/${group.groupId}/prices`))?.results ?? [];

  const numberByProduct = new Map();
  for (const product of products) {
    const raw = (product.extendedData ?? []).find((entry) => entry.name === "Number")?.value;
    if (!raw) continue;
    const number = String(raw).split("/")[0].trim().replace(/^0+(?=\d)/, "");
    const key = `${set.id}-${number}`;
    if (!known.get(set.id)?.has(key)) continue;
    const wanted = nameByKey.get(key) ?? "";
    if (wanted && !tidy(product.name).includes(wanted)) continue;
    numberByProduct.set(product.productId, key);
  }

  const rows = {};
  for (const price of prices) {
    const cardKey = numberByProduct.get(price.productId);
    if (!cardKey) continue;
    const kind = KIND[String(price.subTypeName ?? "").toLowerCase()];
    if (!kind) continue;
    const value = price.marketPrice ?? price.midPrice;
    if (typeof value !== "number" || value <= 0) continue;
    if (!rows[cardKey]) rows[cardKey] = {};
    if (rows[cardKey][kind] === undefined || value < rows[cardKey][kind]) rows[cardKey][kind] = cents(value);
  }

  const path = `${OUT}/${set.id}.json`;
  const before = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { prices: {} };
  const merged = { ...before.prices, ...rows };
  writeFileSync(path, JSON.stringify({ updated: today, prices: merged }));
  filled += 1;
  console.log(`${set.id.padEnd(8)} ${set.name}: ${Object.keys(rows).length} cards priced (group ${group.groupId})`);
  await sleep(WAIT);
}

const missing = catalog.sets.filter((set) => {
  const path = `${OUT}/${set.id}.json`;
  return !existsSync(path) || Object.keys(JSON.parse(readFileSync(path, "utf8")).prices ?? {}).length === 0;
});
console.log(`done: ${filled} sets filled this run, ${catalog.sets.length - missing.length} sets with prices, ${missing.length} without`);
if (missing.length) console.log(`still without: ${missing.map((set) => set.id).join(" ")}`);
