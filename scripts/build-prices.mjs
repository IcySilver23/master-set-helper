// Market prices from the pokemontcg.io API (TCGplayer data). One file per set,
// so the set page loads only the prices it shows.
// Run: npm run prices
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const API = "https://api.pokemontcg.io/v2/cards";
const OUT = "public/data/prices";
const PAGE = 250;
const WORKERS = 4;
const WAIT = 150;

// The API names a printing in its own way. Map it to this app's kinds.
const KIND = {
  normal: "normal",
  holofoil: "holofoil",
  reverseHolofoil: "reverse",
  unlimited: "normal",
  unlimitedHolofoil: "holofoil",
  firstEditionNormal: "firstEdition",
  firstEditionHolofoil: "firstEdition",
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const cents = (value) => Math.round(value * 100) / 100;

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));
// With set ids on the command line, only those sets are fetched again.
const only = process.argv.slice(2);
const sets = only.length ? catalog.sets.filter((set) => only.includes(set.id)) : catalog.sets;
if (only.length) console.log(`fetching ${sets.length} of ${catalog.sets.length} sets`);

async function fetchPage(setId, page, tries = 5) {
  const url = `${API}?q=set.id:${setId}&pageSize=${PAGE}&page=${page}&select=id,tcgplayer`;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
      if (res.status === 404) return null;
      if (res.status !== 429 && res.status < 500) return null;
    } catch {
      // Network hiccup. Try again.
    }
    await sleep(1200 * (attempt + 1));
  }
  return null;
}

async function fetchSet(setId) {
  const rows = [];
  for (let page = 1; page <= 5; page += 1) {
    const body = await fetchPage(setId, page);
    if (!body) return page === 1 ? null : rows;
    rows.push(...(body.data ?? []));
    if (!body.data || body.data.length < PAGE) break;
  }
  return rows;
}

function pricesOf(tcgplayer) {
  const raw = tcgplayer?.prices;
  if (!raw) return null;
  const out = {};
  for (const [name, value] of Object.entries(raw)) {
    const kind = KIND[name];
    if (!kind) continue;
    const market = typeof value?.market === "number" ? value.market : value?.mid;
    if (typeof market !== "number" || market <= 0) continue;
    if (out[kind] === undefined || market < out[kind]) out[kind] = cents(market);
  }
  return Object.keys(out).length ? out : null;
}

async function buildSet(set) {
  const rows = await fetchSet(set.id);
  if (!rows) return null;

  const prices = {};
  let updated = "";
  for (const row of rows) {
    const stamp = row.tcgplayer?.updatedAt;
    if (stamp && stamp > updated) updated = stamp;
    const cardPrices = pricesOf(row.tcgplayer);
    if (cardPrices) prices[row.id] = cardPrices;
  }

  return { file: { updated: updated.replaceAll("/", "-"), prices }, cards: rows.length };
}

mkdirSync(OUT, { recursive: true });

let done = 0;
let kept = 0;

async function worker(queue) {
  while (queue.length) {
    const set = queue.shift();
    const result = await buildSet(set);
    if (result) {
      writeFileSync(`${OUT}/${set.id}.json`, JSON.stringify(result.file));
    } else {
      kept += 1;
      console.log(`! ${set.id} ${set.name}: no answer, kept the old file`);
    }
    done += 1;
    if (done % 20 === 0) console.log(`… ${done} of ${sets.length} sets`);
    await sleep(WAIT);
  }
}

const queue = [...sets];
await Promise.all(Array.from({ length: WORKERS }, () => worker(queue)));

// The index covers every saved set, so a run for a few sets keeps the rest.
const indexSets = {};
let newest = "";
for (const set of catalog.sets) {
  const path = `${OUT}/${set.id}.json`;
  if (!existsSync(path)) continue;
  const file = JSON.parse(readFileSync(path, "utf8"));
  if (file.updated > newest) newest = file.updated;
  const full = Object.values(file.prices).reduce((sum, row) => sum + Math.min(...Object.values(row)), 0);
  indexSets[set.id] = { priced: Object.keys(file.prices).length, cards: set.total, full: cents(full) };
}
writeFileSync(`${OUT}/index.json`, JSON.stringify({ updated: newest, sets: indexSets }));

const withPrices = Object.keys(indexSets).length;
const missing = catalog.sets.length - withPrices;
console.log(`done: ${withPrices} sets with prices, ${kept} failed this run, ${missing} sets still without`);
