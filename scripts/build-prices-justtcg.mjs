// Prices from JustTCG for the sets the old pokemontcg.io API has no price for.
// Free plan: 100 requests a day, 1,000 a month, 20 cards per request.
// Run: JUSTTCG_API_KEY=... npm run prices:new
//      npm run prices:new -- me6 me5 me4
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const API = "https://api.justtcg.com/v1";
const OUT = "public/data/prices";
const PAGE = 20; // The free plan returns at most 20 cards per request.
const CONDITION = "near mint";

const key = process.env.JUSTTCG_API_KEY || readEnvKey();
if (!key) {
  console.error("No key. Add JUSTTCG_API_KEY to your shell or to a .env file.");
  process.exit(1);
}

function readEnvKey() {
  if (!existsSync(".env")) return "";
  const line = readFileSync(".env", "utf8")
    .split(/\r?\n/)
    .find((row) => row.startsWith("JUSTTCG_API_KEY="));
  return line ? line.slice("JUSTTCG_API_KEY=".length).trim() : "";
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const cents = (value) => Math.round(value * 100) / 100;
const tidy = (name) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
// "ME06: Delta Reign" is the same set as "Delta Reign".
const plain = (name) => String(name ?? "").replace(/^[A-Z0-9]{1,6}:\s*/, "");

async function call(path, tries = 4) {
  for (let attempt = 0; attempt < tries; attempt += 1) {
    const res = await fetch(`${API}${path}`, { headers: { "x-api-key": key } });
    if (res.ok) return await res.json();
    if (res.status === 401 || res.status === 403) {
      throw new Error("The key was refused. Check it in the JustTCG dashboard.");
    }
    if (res.status === 429) {
      console.error("  rate limit hit, waiting");
      await sleep(20000);
      continue;
    }
    if (res.status < 500) return null;
    await sleep(1500 * (attempt + 1));
  }
  return null;
}

/** Which printing the price belongs to, in this app's words. */
function kindOf(printing) {
  const name = String(printing ?? "").toLowerCase();
  if (!name) return null;
  if (name.includes("reverse")) return "reverse";
  if (name.includes("1st")) return "firstEdition";
  if (name.includes("holo") || name.includes("foil")) return "holofoil";
  if (name.includes("normal")) return "normal";
  return null;
}

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));
const only = process.argv.slice(2);

// The card keys this app knows, so a price file holds no other card.
const setIdOfIndex = new Map(catalog.sets.map((set) => [set.index, set.id]));
const known = new Map();
for (const row of catalog.cards) {
  const setId = setIdOfIndex.get(row[0]);
  if (!setId) continue;
  const key = `${setId}-${row[1]}`;
  if (!known.has(setId)) known.set(setId, new Set());
  known.get(setId).add(key);
}

// A set needs prices when its file is missing or has no priced card.
const needs = catalog.sets.filter((set) => {
  // A set named on the command line is fetched again, even with prices.
  if (only.length) return only.includes(set.id);
  const path = `${OUT}/${set.id}.json`;
  if (!existsSync(path)) return true;
  return Object.keys(JSON.parse(readFileSync(path, "utf8")).prices ?? {}).length === 0;
});

if (!needs.length) {
  console.log("Every set already has prices.");
  process.exit(0);
}

const setList = await call("/sets?game=pokemon");
if (!setList) {
  console.error("The set list did not load. Try again later.");
  process.exit(1);
}
const byName = new Map();
const all = setList.data ?? setList.sets ?? [];
for (const entry of all) {
  byName.set(tidy(plain(entry.name)), entry.id ?? entry.uuid);
}

// Fallback: the same release day and a near card count.
function remoteSetId(set) {
  const hit = byName.get(tidy(set.name));
  if (hit) return hit;
  const near = all.find(
    (entry) =>
      String(entry.release_date ?? "").slice(0, 10) === set.released &&
      Math.abs((entry.cards_count ?? 0) - set.total) <= 5,
  );
  return near ? near.id ?? near.uuid : null;
}

mkdirSync(OUT, { recursive: true });
let requests = 0;

for (const set of needs) {
  const remote = remoteSetId(set);
  if (!remote) {
    console.log(`? ${set.id} ${set.name}: JustTCG has no set with that name`);
    continue;
  }

  const prices = {};
  let updated = "";
  let offset = 0;
  let cards = [];
  while (offset < 1000) {
    const page = await call(`/cards?game=pokemon&set=${encodeURIComponent(remote)}&limit=${PAGE}&offset=${offset}`);
    requests += 1;
    if (!page) break;
    const rows = page.data ?? [];
    cards = cards.concat(rows);
    if (rows.length < PAGE) break;
    offset += PAGE;
    // The free plan allows 10 requests a minute.
    await sleep(7000);
  }

  for (const card of cards) {
    // JustTCG writes "138/103"; this app keeps the number alone.
    const number = String(card.number ?? "")
      .split("/")[0]
      .trim()
      .replace(/^0+(?=\d)/, "");
    if (!number) continue;
    const cardKey = `${set.id}-${number}`;
    const valid = known.get(set.id);
    if (valid && !valid.has(cardKey)) continue;
    const row = {};
    for (const variant of card.variants ?? []) {
      const kind = kindOf(variant.printing);
      if (!kind) continue;
      if (String(variant.condition ?? "").toLowerCase() !== CONDITION) continue;
      const value = typeof variant.price === "number" ? variant.price : variant.lastKnownPrice;
      if (typeof value !== "number" || value <= 0) continue;
      if (row[kind] === undefined || value < row[kind]) row[kind] = cents(value);
      if (variant.lastUpdated) {
        const stamp = new Date(variant.lastUpdated * 1000).toISOString().slice(0, 10);
        if (stamp > updated) updated = stamp;
      }
    }
    if (Object.keys(row).length) prices[cardKey] = row;
  }

  const path = `${OUT}/${set.id}.json`;
  const before = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { prices: {} };
  const merged = { ...before.prices, ...prices };
  writeFileSync(path, JSON.stringify({ updated: updated || before.updated || "", prices: merged }));
  console.log(`${set.id.padEnd(8)} ${set.name}: ${Object.keys(prices).length} cards priced (${cards.length} read)`);
  await sleep(7000);
}

// Rebuild the index over every saved set.
const indexSets = {};
let newest = "";
for (const set of catalog.sets) {
  const path = `${OUT}/${set.id}.json`;
  if (!existsSync(path)) continue;
  const file = JSON.parse(readFileSync(path, "utf8"));
  if ((file.updated ?? "") > newest) newest = file.updated;
  const full = Object.values(file.prices).reduce((sum, row) => sum + Math.min(...Object.values(row)), 0);
  indexSets[set.id] = { priced: Object.keys(file.prices).length, cards: set.total, full: cents(full) };
}
writeFileSync(`${OUT}/index.json`, JSON.stringify({ updated: newest, sets: indexSets }));

const unpriced = catalog.sets.filter((set) => !indexSets[set.id]).length;
console.log(`done: ${requests} requests, ${Object.keys(indexSets).length} sets with prices, ${unpriced} without`);
