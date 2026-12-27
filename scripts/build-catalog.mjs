// Builds public/data/catalog.json from the open Pokemon TCG card data dump.
//
// Source: https://github.com/PokemonTCG/pokemon-tcg-data (one JSON file per set).
// The output keeps only what a master set checklist needs:
//   sets:  { id, name, series, printed, total, released, code }
//   cards: [ setIndex, number, name, supertype, subtypes, rarity, types, dex, imageBase?, artist? ]
//   cameos: { dex: [cardKey, ...] }  (secondary Pokémon cards, optional in lists)
//
// A few sets (the newest Mega Evolution sets) have no art on
// images.pokemontcg.io yet. Those cards use an image base from TCGdex. The
// Classic Collections use saved anniversary scans under public/data/art/classic.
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
    if (card.artist && String(card.artist).replace(/\s+/g, " ").trim()) {
      cards[cards.length - 1][9] = String(card.artist).replace(/\s+/g, " ").trim();
    }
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

// Subtypes for a TCGdex promo card, in the catalog format.
function promoSubtypes(detail) {
  if (detail?.category === "Trainer") return detail.trainerType ?? "";
  if (detail?.category === "Energy") return detail.energyType ?? "";
  if (detail?.category !== "Pokemon") return "";
  const stage = detail.stage ?? "";
  const suffix = detail.suffix ?? "";
  if (stage === "Basic" || stage === "Stage 1" || stage === "Stage 2") {
    return suffix ? `${stage}|${suffix}` : stage;
  }
  return stage || suffix;
}

// Read card details from TCGdex in small batches. Card numbers lose their
// leading zeros so they match the TCGplayer product numbers. The art comes
// from Scrydex, which has a picture for every promo card.
async function tcgdexPromoRows(index, list, setId, withSubtypes = false) {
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
        withSubtypes ? promoSubtypes(detail) : "",
        detail?.rarity ?? "Promo",
        (detail?.types ?? []).join("|"),
        (detail?.dexId ?? []).join("|"),
        `https://images.scrydex.com/pokemon/${setId}-${number}`,
        detail?.illustrator ? String(detail.illustrator).replace(/\s+/g, " ").trim() : undefined,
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

/* ----------------------------------------- Sword & Shield promo cards */

// The card data dump's SWSH promo file skips cards 299, 300 and 301 (cards
// 302 to 307 are in the dump), so the missing cards are read from TCGdex.
async function addMissingSwshPromos() {
  const set = sets.find((entry) => entry.id === "swshp");
  if (!set) return;
  let dex;
  try {
    dex = await cached("tcgdex-swshp", `${TCGDEX}/sets/swshp`);
  } catch {
    console.log("SWSH promos: TCGdex data did not load");
    return;
  }
  const have = new Set(cards.filter((row) => row[0] === set.index).map((row) => row[1]));
  const missing = (dex.cards ?? []).filter(
    (card) => !have.has(String(card.localId).replace(/^0+(?=\d)/, "")),
  );
  if (missing.length) {
    const rows = await tcgdexPromoRows(set.index, missing, "swshp", true);
    cards.push(...rows);
    console.log(`SWSH promos: ${rows.length} cards read from TCGdex`);
  }
  const count = cards.filter((row) => row[0] === set.index).length;
  set.printed = dex.cardCount?.official ?? set.printed;
  set.total = Math.max(dex.cardCount?.total ?? count, count);
}

await addMissingSwshPromos();

/* --------------------------------------------------------------- artists */

// The card data dump has no artist credit for some newer sets and for a few
// cards in older sets. TCGdex has an illustrator for each of those cards, so
// read the missing credits from there.
const TCGDEX_ARTIST_SETS = {
  ...TCGDEX_OVERRIDES,
  svp: "svp",
  sve: "sve",
  mep: "mep",
  sv1: "sv01",
  sv2: "sv02",
  sv3: "sv03",
  sv3pt5: "sv03.5",
  sv4: "sv04",
  sv5: "sv05",
  sv6: "sv06",
  sv6pt5: "sv06.5",
  sv7: "sv07",
  sv8: "sv08",
  sv8pt5: "sv08.5",
  sv9: "sv09",
  sv10: "sv10",
  zsv10pt5: "sv10.5b",
  rsv10pt5: "sv10.5w",
  sm35: "sm3.5",
  swsh12pt5: "swsh12.5",
  tk1a: "tk-ex-latia",
  tk1b: "tk-ex-latio",
  tk2a: "tk-ex-p",
  tk2b: "tk-ex-m",
};

async function fillMissingArtists() {
  const setByIndex = new Map(sets.map((set) => [set.index, set]));
  const rowsBySet = new Map();
  for (const row of cards) {
    if (row[9]) continue;
    const bucket = rowsBySet.get(row[0]);
    if (bucket) bucket.push(row);
    else rowsBySet.set(row[0], [row]);
  }
  if (!rowsBySet.size) return;

  const dexSets = await cached("tcgdex-sets", `${TCGDEX}/sets`);
  const byName = new Map();
  for (const entry of dexSets) {
    const key = bareName(entry.name.replace(/&/g, ""));
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(entry);
  }

  // Match the catalog rows to TCGdex card ids first, then read only the card
  // details that are still missing an artist.
  const jobs = [];
  const unmatched = [];
  for (const [index, rows] of rowsBySet) {
    const set = setByIndex.get(index);
    if (!set) continue;
    const override = TCGDEX_ARTIST_SETS[set.id];
    let match = override ? dexSets.find((entry) => entry.id === override) : undefined;
    if (!match) {
      const hits = byName.get(bareName(set.name.replace(/&/g, ""))) ?? [];
      if (hits.length === 1) match = hits[0];
      else if (hits.length > 1) match = hits.find((entry) => entry.id === set.id) ?? hits[0];
    }
    if (!match) {
      for (const row of rows) unmatched.push(`${set.id}-${row[1]} ${row[2]} (no TCGdex set)`);
      continue;
    }
    let detail;
    try {
      detail = await cached(`tcgdex-set-${match.id}`, `${TCGDEX}/sets/${match.id}`);
    } catch {
      for (const row of rows) unmatched.push(`${set.id}-${row[1]} ${row[2]} (TCGdex set ${match.id} failed)`);
      continue;
    }
    const tcards = detail.cards ?? [];
    const byNo = new Map();
    const byNoName = new Map();
    for (const card of tcards) {
      const no = bareNumber(card.localId);
      if (!byNo.has(no)) byNo.set(no, []);
      byNo.get(no).push(card);
      byNoName.set(`${no}|${bareName(card.name)}`, card);
    }
    for (const row of rows) {
      const no = bareNumber(row[1]);
      let card = byNoName.get(`${no}|${bareName(row[2])}`);
      if (!card) {
        const cands = byNo.get(no) ?? [];
        if (cands.length === 1) card = cands[0];
        else {
          const hits = cands.filter((entry) => bareName(entry.name) === bareName(row[2]));
          if (hits.length === 1) card = hits[0];
        }
      }
      if (!card) {
        const hits = tcards.filter((entry) => bareName(entry.name) === bareName(row[2]));
        if (hits.length === 1) card = hits[0];
      }
      if (!card) {
        unmatched.push(`${set.id}-${row[1]} ${row[2]} (not in TCGdex ${match.id})`);
        continue;
      }
      jobs.push({ row, tcgdexId: card.id });
    }
  }

  let cursor = 0;
  let filled = 0;
  let failed = 0;
  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      try {
        const detail = await cached(`tcgdex-card-${job.tcgdexId}`, `${TCGDEX}/cards/${job.tcgdexId}`);
        const artist = detail?.illustrator ? String(detail.illustrator).replace(/\s+/g, " ").trim() : "";
        if (artist) {
          job.row[9] = artist;
          filled += 1;
        } else {
          failed += 1;
        }
      } catch {
        failed += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  console.log(`Artists: ${filled} missing credits filled from TCGdex (${failed} failed, ${unmatched.length} unmatched)`);
  if (unmatched.length) console.log(`Artist gaps: ${unmatched.slice(0, 12).join("; ")}${unmatched.length > 12 ? " …" : ""}`);
}

await fillMissingArtists();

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
// has no art for the Classic Collections, so they use saved scans of the
// anniversary cards themselves (with the 25th or 30th mark and the gold
// border). McDonald's promos borrow the picture of the original printing.
// The McDonald's pictures below are the sources Bulbapedia lists for each
// card. Any other reprint uses the closest same-name card.

// Saved scans of the Classic Collection cards. The key is "number|name" so
// the cards that share a number each get their own picture.
const CLASSIC_ART = {
  cel25c: {
    "2|Blastoise": "cel25c-2_A.png",
    "4|Charizard": "cel25c-4_A.png",
    "15|Venusaur": "cel25c-15_A1.png",
    "15|Here Comes Team Rocket!": "cel25c-15_A2.png",
    "15|Rocket's Zapdos": "cel25c-15_A3.png",
    "15|Claydol": "cel25c-15_A4.png",
    "73|Imposter Professor Oak": "cel25c-73_A.png",
    "8|Dark Gyarados": "cel25c-8_A.png",
    "24|_____'s Pikachu": "cel25c-24_A.png",
    "20|Cleffa": "cel25c-20_A.png",
    "66|Shining Magikarp": "cel25c-66_A.png",
    "9|Team Magma's Groudon": "cel25c-9_A.png",
    "86|Rocket's Admin.": "cel25c-86_A.png",
    "88|Mew ex": "cel25c-88_A.png",
    "93|Gardevoir ex δ": "cel25c-93_A.png",
    "17|Umbreon ★": "cel25c-17_A.png",
    "109|Luxray GL LV.X": "cel25c-109_A.png",
    "145|Garchomp C LV.X": "cel25c-145_A.png",
    "107|Donphan": "cel25c-107_A.png",
    "113|Reshiram": "cel25c-113_A.png",
    "114|Zekrom": "cel25c-114_A.png",
    "54|Mewtwo-EX": "cel25c-54_A.png",
    "97|Xerneas-EX": "cel25c-97_A.png",
    "76|M Rayquaza-EX": "cel25c-76_A.png",
    "60|Tapu Lele-GX": "cel25c-60_A.png",
  },
  me55c: {
    "58|Pikachu": "me55c-58.png",
    "4|Charizard": "me55c-4.png",
    "18|Misty": "me55c-18.png",
    "69|Erika's Jigglypuff": "me55c-69.png",
    "25|Sneasel": "me55c-25.png",
    "106|Shining Celebi": "me55c-106.png",
    "149|Lugia": "me55c-149.png",
    "5|Delcatty": "me55c-5.png",
    "19|Dark Tyranitar": "me55c-19.png",
    "108|Scizor ex": "me55c-108.png",
    "11|Metagross": "me55c-11.png",
    "106|Palkia LV.X": "me55c-106p.png",
    "43|Uxie": "me55c-43.png",
    "47|Crobat G": "me55c-47.png",
    "94|Gengar": "me55c-94.png",
    "99|Darkrai & Cresselia LEGEND": "me55c-99.png",
    "100|Darkrai & Cresselia LEGEND": "me55c-100.png",
    "101|N": "me55c-101.png",
    "85|Rayquaza-EX": "me55c-85.png",
    "11|Genesect-EX": "me55c-11g.png",
    "106|M Gardevoir-EX": "me55c-106m.png",
    "41|Greninja BREAK": "me55c-41.png",
    "89|Solgaleo-GX": "me55c-89.png",
    "57|Buzzwole-GX": "me55c-57.png",
    "33|Pikachu & Zekrom-GX": "me55c-33.png",
    "138|Zacian V": "me55c-138.png",
    "50|Raikou": "me55c-50.png",
    "114|Mew VMAX": "me55c-114.png",
    "123|Arceus VSTAR": "me55c-123.png",
    "203|Magikarp": "me55c-203.png",
  },
};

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
  let own = 0;
  for (const row of cards) {
    const set = setByIndex.get(row[0]);
    if (!blank.has(set)) continue;
    const ownFile = CLASSIC_ART[set.id]?.[`${row[1]}|${row[2]}`];
    if (ownFile) {
      row[8] = `data/art/classic/${ownFile}`;
      own += 1;
      continue;
    }
    const fixed = MCD_ART[`${set.id}-${row[1]}`];
    if (fixed) {
      row[8] = fixed;
      filled += 1;
      continue;
    }
    const matches = pool.filter((card) => card[2] === row[2]);
    if (!matches.length) continue;
    const released = Date.parse(set.released);
    const pick = matches
      .slice()
      .sort((a, b) => Math.abs(date(a) - released) - Math.abs(date(b) - released) || date(a) - date(b))[0];
    row[8] = artBase(pick);
    filled += 1;
  }

  // Every Classic Collection card must use its own saved scan. Fail the build
  // if a new card or a name change misses the map above.
  for (const id of ["cel25c", "me55c"]) {
    const classicSet = sets.find((set) => set.id === id);
    if (!classicSet) continue;
    for (const row of rowsBySet.get(classicSet.index) ?? []) {
      const file = row[8];
      if (!file.startsWith("data/art/classic/") || !existsSync(`public/${file}`)) {
        throw new Error(`Classic Collection card has no saved scan: ${id}-${row[1]} ${row[2]}`);
      }
    }
  }

  console.log(`Reprint art: ${own} cards use their own picture, ${filled} cards use the original picture`);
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

/* ---------------------------------------------------------- card cameos */

// Secondary Pokémon cards come from Card Cameos (scripts/build-cameo-data.mjs).
// Keep only keys that exist in the catalog.
let cameos = {};
if (existsSync("scripts/data/pokemon-cameos.json")) {
  const rawCameos = JSON.parse(await readFile("scripts/data/pokemon-cameos.json", "utf8"));
  const valid = new Set(cards.map((row) => `${setIdByIndex.get(row[0])}-${row[1]}`));
  let count = 0;
  for (const [dex, keys] of Object.entries(rawCameos)) {
    const kept = (Array.isArray(keys) ? keys : []).filter((key) => valid.has(key));
    if (kept.length) {
      cameos[dex] = kept;
      count += kept.length;
    }
  }
  console.log(`Cameos: ${Object.keys(cameos).length} species, ${new Set(Object.values(cameos).flat()).size} cards (${count} links)`);
}

await mkdir("public/data", { recursive: true });
const payload = { generated: new Date().toISOString().slice(0, 10), sets, cards, cameos };
await writeFile(OUT, JSON.stringify(payload));
console.log(`Wrote ${OUT}: ${sets.length} sets, ${cards.length} cards, ${(JSON.stringify(payload).length / 1e6).toFixed(2)} MB`);
if (missing.length) console.log(`Missing card files: ${missing.join(", ")}`);
