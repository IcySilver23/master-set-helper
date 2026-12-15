// Builds public/data/catalog.json from the open Pokemon TCG card data dump.
//
// Source: https://github.com/PokemonTCG/pokemon-tcg-data (one JSON file per set).
// The output keeps only what a master set checklist needs:
//   sets:  { id, name, series, printed, total, released, code }
//   cards: [ setIndex, number, name, supertype, subtypes, rarity, types, dex, imageBase? ]
//
// A few sets (the newest Mega Evolution sets and the Classic Collections) have
// no art on images.pokemontcg.io yet. For those cards the last field holds an
// image base from TCGdex instead, so the app can show the picture after the
// first source fails.
//
// Everything (set logos, card images) is derived from the set id and card
// number on the client, so no image URLs are stored here.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const API = "https://raw.githubusercontent.com/PokemonTCG/pokemon-tcg-data/master";
const UA = "master-set-helper/1.0 (personal collection tracker)";
const OUT = "public/data/catalog.json";
const CACHE = ".cache";
const CONCURRENCY = 6;

const SUPERTYPE = { "Pokémon": "P", Trainer: "T", Energy: "E" };

async function getJson(url, tries = 4) {
  let last;
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      return await res.json();
    } catch (error) {
      last = error;
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw last;
}

async function cached(name, url) {
  const path = `${CACHE}/${name}.json`;
  if (existsSync(path)) return JSON.parse(await readFile(path, "utf8"));
  const data = await getJson(url);
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, JSON.stringify(data));
  return data;
}

const rawSets = await cached("sets-en", `${API}/sets/en.json`);
const sets = [];
const cards = [];
const missing = [];

const loaded = new Array(rawSets.length);
let done = 0;
let cursor = 0;
async function worker() {
  while (cursor < rawSets.length) {
    const pos = cursor++;
    const set = rawSets[pos];
    let raw;
    try {
      raw = await cached(`cards-${set.id}`, `${API}/cards/en/${set.id}.json`);
    } catch {
      missing.push(set.id);
      continue;
    }
    if (!Array.isArray(raw) || raw.length === 0) {
      missing.push(set.id);
      continue;
    }
    loaded[pos] = { set, raw };
    done += 1;
    if (done % 20 === 0) console.log(`${done}/${rawSets.length} sets loaded`);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

// Keep the source set order, so a rebuild does not shuffle set indices.
for (const item of loaded) {
  if (!item) continue;
  const { set, raw } = item;
  const index = sets.length;
  sets.push({
    index,
    id: set.id,
    name: set.name,
    series: set.series,
    printed: set.printedTotal ?? raw.length,
    total: Math.max(set.total ?? raw.length, raw.length),
    released: (set.releaseDate ?? "").replace(/\//g, "-"),
    code: set.ptcgoCode ?? "",
  });
  for (const card of raw) {
    cards.push([
      index,
      String(card.number ?? ""),
      card.name ?? "",
      SUPERTYPE[card.supertype] ?? "P",
      (card.subtypes ?? []).join("|"),
      card.rarity ?? "",
      (card.types ?? []).join("|"),
      (card.nationalPokedexNumbers ?? []).join("|"),
    ]);
  }
}

/* ---------------------------------------------------- fallback card images */

const TCGDEX = "https://api.tcgdex.net/v2/en";
const TCGDEX_OVERRIDES = {
  mcd14: "2014xy",
  mcd15: "2015xy",
  mcd17: "2017sm",
  mcd18: "2018sm",
  cel25c: "cel25cc",
  me2pt5: "me02.5",
  me3: "me03",
  me4: "me04",
  me5: "me05",
  me6: "me06",
  me55: "30th",
  me55c: "30th-c",
};

const bareNumber = (value) => String(value).toLowerCase().replace(/^0+(?=\d)/, "");
const bareName = (value) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

/* ------------------------------------------------- Mega Evolution promos */

// The card data dump has no file for the ME Black Star Promos, so that set is
// read from TCGdex, which also serves the card art. Card numbers lose their
// leading zeros so they match the TCGplayer product numbers.
const SUPERTYPE_OF = { Pokemon: "P", Trainer: "T", Energy: "E" };

// Read card details from TCGdex in small batches. Card numbers lose their
// leading zeros so they match the TCGplayer product numbers. The art comes
// from Scrydex, which has a picture for every promo card.
async function tcgdexPromoRows(index, list, setId) {
  const rows = [];
  for (let i = 0; i < list.length; i += 6) {
    const batch = list.slice(i, i + 6);
    const details = await Promise.all(
      batch.map((card) => cached(`tcgdex-card-${card.id}`, `${TCGDEX}/cards/${card.id}`).catch(() => null)),
    );
    details.forEach((detail, j) => {
      const card = batch[j];
      const number = String(card.localId).replace(/^0+(?=\d)/, "");
      rows.push([
        index,
        number,
        detail?.name ?? card.name,
        SUPERTYPE_OF[detail?.category] ?? "P",
        "",
        detail?.rarity ?? "Promo",
        (detail?.types ?? []).join("|"),
        (detail?.dexId ?? []).join("|"),
        `https://images.scrydex.com/pokemon/${setId}-${number}`,
      ]);
    });
  }
  return rows;
}

async function addMegaPromos() {
  if (sets.some((set) => set.id === "mep")) return;
  const dex = await cached("tcgdex-mep", `${TCGDEX}/sets/mep`);
  const index = sets.length;
  const rows = await tcgdexPromoRows(index, dex.cards ?? [], "mep");
  sets.push({
    index,
    id: "mep",
    name: "ME Black Star Promos",
    series: dex.serie?.name ?? "Mega Evolution",
    printed: rows.length,
    total: rows.length,
    released: dex.releaseDate ?? "",
    code: "",
  });
  cards.push(...rows);
  console.log(`ME promos: ${rows.length} cards read from TCGdex`);
}

await addMegaPromos();

/* ------------------------------------------- Scarlet & Violet promo cards */

// The card data dump's SVP file stops at card 165, so the rest of the SVP
// promos are read from TCGdex. Card numbers lose their leading zeros so they
// match the TCGplayer product numbers.
async function addMissingSvpPromos() {
  const set = sets.find((entry) => entry.id === "svp");
  if (!set) return;
  let dex;
  try {
    dex = await cached("tcgdex-svp", `${TCGDEX}/sets/svp`);
  } catch {
    console.log("SV promos: TCGdex data did not load");
    return;
  }
  const have = new Set(cards.filter((row) => row[0] === set.index).map((row) => row[1]));
  const missing = (dex.cards ?? []).filter(
    (card) => !have.has(String(card.localId).replace(/^0+(?=\d)/, "")),
  );
  if (missing.length) {
    const rows = await tcgdexPromoRows(set.index, missing, "svp");
    cards.push(...rows);
    console.log(`SV promos: ${rows.length} cards read from TCGdex`);
  }
  const count = cards.filter((row) => row[0] === set.index).length;
  set.printed = dex.cardCount?.official ?? Math.min(count, 225);
  set.total = Math.max(dex.cardCount?.total ?? count, count);
}

await addMissingSvpPromos();

// Single cards the card host is missing. Most come from TCGdex, the rest from
// scans saved in the project. Found by scripts/check-images.mjs.
const EXTRA_IMAGES = {
  "ecard2-67": "https://assets.tcgdex.net/en/ecard/ecard2/67",
  "ex5-102": "https://assets.tcgdex.net/en/ex/ex5/102",
  "ex10-?": "data/art/ex10-unown.jpg",
  "hsp-HGSS18": "data/art/hsp-HGSS18.jpg",
  "svp-102": "data/art/svp-102.jpg",
  // One scan covers the three Mew cards; they share the same picture.
  "me55-B": "data/art/me55-mew.jpg",
  "me55-R": "data/art/me55-mew.jpg",
  "me55-G": "data/art/me55-mew.jpg",
};

async function addFallbackImages() {
  const rowsBySet = new Map();
  for (const row of cards) {
    const bucket = rowsBySet.get(row[0]);
    if (bucket) bucket.push(row);
    else rowsBySet.set(row[0], [row]);
  }

  const failing = [];
  let probe = 0;
  async function probeWorker() {
    while (probe < sets.length) {
      const set = sets[probe++];
      const first = rowsBySet.get(set.index)?.[0];
      if (!first) continue;
      const url = `https://images.pokemontcg.io/${set.id}/${encodeURIComponent(first[1])}.png`;
      try {
        const res = await fetch(url, { method: "HEAD" });
        if (!res.ok) failing.push(set);
      } catch {
        failing.push(set);
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, probeWorker));
  if (!failing.length) return;

  const dexSets = await cached("tcgdex-sets", `${TCGDEX}/sets`);
  const byName = new Map(dexSets.map((entry) => [bareName(entry.name), entry]));

  for (const set of failing) {
    const override = TCGDEX_OVERRIDES[set.id];
    const match = override ? dexSets.find((entry) => entry.id === override) : byName.get(bareName(set.name));
    if (!match) {
      console.log(`No image source for ${set.id} (${set.name})`);
      continue;
    }
    let detail;
    try {
      detail = await cached(`tcgdex-${match.id}`, `${TCGDEX}/sets/${match.id}`);
    } catch {
      console.log(`TCGdex set ${match.id} did not load`);
      continue;
    }
    const images = new Map();
    for (const card of detail.cards ?? []) {
      if (card.image) images.set(bareNumber(card.localId), card.image);
    }
    let filled = 0;
    const rows = rowsBySet.get(set.index) ?? [];
    for (const row of rows) {
      const image = images.get(bareNumber(row[1]));
      if (image) {
        row[8] = image;
        filled += 1;
      }
    }

    // Classic Collections keep their original card numbers, which do not
    // match TCGdex's own numbering. Fall back to a name that is unique in both
    // the TCGdex set and this set.
    if (!filled) {
      const byName = new Map();
      const repeated = new Set();
      for (const card of detail.cards ?? []) {
        if (!card.image) continue;
        const key = card.name.toLowerCase();
        if (byName.has(key)) repeated.add(key);
        else byName.set(key, card.image);
      }
      for (const row of rows) {
        const key = row[2].toLowerCase();
        if (!repeated.has(key) && byName.has(key)) {
          row[8] = byName.get(key);
          filled += 1;
        }
      }
    }

    if (!filled) {
      // No art anywhere: tell the app to show its own empty frame instead of
      // the placeholder image the card host serves with a 404 status.
      for (const row of rows) row[8] = "";
    }
    console.log(`${set.id} → ${match.id}: ${filled}/${rows.length} fallback images`);
  }
}

await addFallbackImages();

/* --------------------------------------------------- reprint card images */

// McDonald's promos and the Classic Collections are reprints. The card host
// has no art for them, so they borrow the picture of the original printing.
// The McDonald's pictures below are the sources Bulbapedia lists for each
// card. Other reprints use the same card number (Classic Collections) or the
// closest same-name card (the rest).
const CLASSIC_NAME = /classic collection/i;
const NAME_ALIASES = { "Imposter Professor Oak": "Impostor Professor Oak" };

const MCD_ART = {
  "mcd14-1": "https://images.pokemontcg.io/xy0/1",
  "mcd14-2": "https://images.pokemontcg.io/xyp/XY01",
  "mcd14-3": "https://images.pokemontcg.io/xyp/XY02",
  "mcd14-4": "https://images.pokemontcg.io/xy0/12",
  "mcd14-5": "data/art/mcd14-5.jpg",
  "mcd14-6": "https://images.pokemontcg.io/xy0/18",
  "mcd14-7": "https://images.pokemontcg.io/xy0/21",
  "mcd14-8": "https://images.pokemontcg.io/xy0/22",
  "mcd14-9": "https://images.pokemontcg.io/xy0/24",
  "mcd14-10": "https://images.pokemontcg.io/xy0/30",
  "mcd14-11": "https://images.pokemontcg.io/xy0/31",
  "mcd14-12": "https://images.pokemontcg.io/xy0/33",
  "mcd15-1": "https://images.pokemontcg.io/xyp/XY36",
  "mcd15-2": "https://images.pokemontcg.io/xy5/10",
  "mcd15-3": "https://images.pokemontcg.io/xyp/XY37",
  "mcd15-4": "https://images.pokemontcg.io/xy5/32",
  "mcd15-5": "https://images.pokemontcg.io/xyp/XY38",
  "mcd15-6": "https://images.pokemontcg.io/xy6/20",
  "mcd15-7": "https://images.pokemontcg.io/xy5/59",
  "mcd15-8": "https://images.pokemontcg.io/xy5/74",
  "mcd15-9": "https://images.pokemontcg.io/xy5/79",
  "mcd15-10": "https://images.pokemontcg.io/xy5/102",
  "mcd15-11": "https://images.pokemontcg.io/xy5/111",
  "mcd15-12": "https://images.pokemontcg.io/xy5/113",
  "mcd17-1": "data/art/mcd17-1.jpg",
  "mcd17-2": "https://images.pokemontcg.io/sm1/13",
  "mcd17-3": "https://assets.tcgdex.net/en/sm/smp/SM172",
  "mcd17-4": "https://assets.tcgdex.net/en/sm/smp/SM175",
  "mcd17-5": "https://images.pokemontcg.io/smp/SM76",
  "mcd17-6": "https://images.pokemontcg.io/smp/SM42",
  "mcd17-7": "https://images.pokemontcg.io/sm1/72",
  "mcd17-8": "https://images.pokemontcg.io/sm1/78",
  "mcd17-9": "https://images.pokemontcg.io/sm1/86",
  "mcd17-10": "https://images.pokemontcg.io/sm1/92",
  "mcd17-11": "https://images.pokemontcg.io/sm1/106",
  "mcd17-12": "https://images.pokemontcg.io/sm1/109",
  "mcd18-1": "https://images.pokemontcg.io/sm1/21",
  "mcd18-2": "https://images.pokemontcg.io/sm1/28",
  "mcd18-3": "https://images.pokemontcg.io/sm3/29",
  "mcd18-4": "https://images.pokemontcg.io/sm4/30",
  "mcd18-5": "https://images.pokemontcg.io/sm2/48",
  "mcd18-6": "https://images.pokemontcg.io/sm2/63",
  "mcd18-7": "https://images.pokemontcg.io/sm4/52",
  "mcd18-8": "https://images.pokemontcg.io/sma/SV27",
  "mcd18-9": "https://images.pokemontcg.io/sm1/94",
  "mcd18-10": "data/art/mcd18-10.jpg",
  "mcd18-11": "https://images.pokemontcg.io/sm1/101a",
  "mcd18-12": "https://images.pokemontcg.io/sm3/103",
};

function addReprintArt() {
  const rowsBySet = new Map();
  for (const row of cards) {
    const bucket = rowsBySet.get(row[0]);
    if (bucket) bucket.push(row);
    else rowsBySet.set(row[0], [row]);
  }

  const setByIndex = new Map(sets.map((set) => [set.index, set]));
  const blank = new Set(
    sets.filter((set) => {
      const rows = rowsBySet.get(set.index) ?? [];
      return rows.length > 0 && rows.every((row) => row[8] === "");
    }),
  );
  if (!blank.size) return;

  const pool = cards.filter((row) => row[8] !== "" && !blank.has(setByIndex.get(row[0])));
  const date = (row) => Date.parse(setByIndex.get(row[0]).released);
  const artBase = (row) =>
    row[8] || `https://images.pokemontcg.io/${setByIndex.get(row[0]).id}/${encodeURIComponent(row[1])}`;

  let filled = 0;
  for (const row of cards) {
    const set = setByIndex.get(row[0]);
    if (!blank.has(set)) continue;
    const fixed = MCD_ART[`${set.id}-${row[1]}`];
    if (fixed) {
      row[8] = fixed;
      filled += 1;
      continue;
    }
    const matches = pool.filter((card) => card[2] === (NAME_ALIASES[row[2]] ?? row[2]));
    if (!matches.length) continue;
    const classic = CLASSIC_NAME.test(set.name);
    const exact = classic ? matches.filter((card) => card[1] === row[1]) : [];
    const options = exact.length ? exact : matches;
    const released = Date.parse(set.released);
    const score = exact.length
      ? (card) => date(card) // the first print comes first
      : (card) => Math.abs(date(card) - released); // the nearest print wins
    const pick = options.slice().sort((a, b) => score(a) - score(b) || date(a) - date(b))[0];
    row[8] = artBase(pick);
    filled += 1;
  }
  console.log(`Reprint art: ${filled} cards use the original picture`);
}

addReprintArt();

const setIdByIndex = new Map(sets.map((set) => [set.index, set.id]));
let extraCount = 0;
for (const row of cards) {
  const key = `${setIdByIndex.get(row[0])}-${row[1]}`;
  if (EXTRA_IMAGES[key]) {
    row[8] = EXTRA_IMAGES[key];
    extraCount += 1;
  }
}
console.log(`Single-card images: ${extraCount} filled by hand`);

/* ------------------------------------------------------------ set logos */

let logoProbe = 0;
async function logoWorker() {
  while (logoProbe < sets.length) {
    const set = sets[logoProbe++];
    try {
      const res = await fetch(`https://images.pokemontcg.io/${set.id}/logo.png`, { method: "HEAD" });
      set.logo = res.ok;
    } catch {
      set.logo = false;
    }
  }
}
await Promise.all(Array.from({ length: 8 }, logoWorker));

await mkdir("public/data", { recursive: true });
const payload = { generated: new Date().toISOString().slice(0, 10), sets, cards };
await writeFile(OUT, JSON.stringify(payload));
console.log(`Wrote ${OUT}: ${sets.length} sets, ${cards.length} cards, ${(JSON.stringify(payload).length / 1e6).toFixed(2)} MB`);
if (missing.length) console.log(`Missing card files: ${missing.join(", ")}`);
