// Turns the saved Card Cameos pages into data files for the app.
//
//   scripts/data/pokemon-cameos.json  dex -> catalog card keys (secondary cards)
//   src/lib/card-cameos.json         Trainer name -> catalog card keys (art cameos)
//
// Source: https://cardcameos.com/ (English card cameo lists). Run
// scripts/fetch-cameos.mjs first to refresh .cache/cameos/pages.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";

const PAGES = ".cache/cameos/pages";
const CATALOG = "public/data/catalog.json";
const OUT_POKEMON = "scripts/data/pokemon-cameos.json";
const OUT_TRAINERS = "src/lib/card-cameos.json";

const catalog = JSON.parse(await readFile(CATALOG, "utf8"));
const setById = new Map(catalog.sets.map((set) => [set.id, set]));
const setIdByIndex = new Map(catalog.sets.map((set) => [set.index, set.id]));

const cardsBySet = new Map();
const keyToDex = new Map();
for (const row of catalog.cards) {
  const setId = setIdByIndex.get(row[0]);
  if (!cardsBySet.has(setId)) cardsBySet.set(setId, []);
  cardsBySet.get(setId).push(row);
  keyToDex.set(`${setId}-${row[1]}`, row[7] ? String(row[7]).split("|").map(Number) : []);
}

const norm = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const bareNumber = (value) => String(value ?? "").toLowerCase().replace(/^0+(?=\d)/, "");
const digits = (value) => String(value ?? "").replace(/\D+/g, "").replace(/^0+(?=\d)/, "");

function decodeEntities(text) {
  return String(text)
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

const SET_ALIASES = {
  "Mega Evolution Black Star Promos": ["mep"],
  "Mega Evolution Base": ["me1"],
  "Scarlet & Violet Base": ["sv1"],
  "Sword & Shield Base": ["swsh1"],
  "Sun & Moon Black Star Promos": ["smp"],
  "HeartGold & SoulSilver Base": ["hgss1"],
  "SV Promos": ["svp"],
  "SVP Promos": ["svp"],
  "MEP Promos": ["mep"],
  "DP Black Star Promo": ["dpp"],
  "DP Black Star Promos": ["dpp"],
  "Base Set": ["base1"],
  "XY Promos": ["xyp"],
  "Platinum Base": ["pl1"],
  // Celebrations and 30th Celebration include a Classic Collection with its
  // own original card numbers, which Card Cameos files under the same name.
  Celebrations: ["cel25", "cel25c"],
  "30th Celebration": ["me55", "me55c"],
};
const setsByNorm = new Map();
for (const set of catalog.sets) {
  const keys = [norm(set.name), norm(set.name.replace(/&/g, ""))];
  for (const key of keys) {
    if (!setsByNorm.has(key)) setsByNorm.set(key, []);
    if (!setsByNorm.get(key).includes(set)) setsByNorm.get(key).push(set);
  }
}
function setCandidates(name) {
  if (SET_ALIASES[name]) return SET_ALIASES[name].map((id) => setById.get(id)).filter(Boolean);
  // Card Cameos writes "Base" sets as "X Base" and often uses a different
  // name for the same set.
  return (
    setsByNorm.get(norm(name)) ??
    setsByNorm.get(norm(String(name).replace(/ Base$/, ""))) ??
    setsByNorm.get(norm(String(name).replace(/ Black Star Promos?$/, " Promos"))) ??
    []
  );
}

const NAME_ALIASES = {
  "Clemont's Quick Thinking": "Clemont's Quick Wit",
};

// Card Cameos lists some characters on their own pages. Merge them into the
// combined character name the Trainers tab uses.
const TRAINER_ALIASES = {
  Charm: "Miss Fortune Sisters",
  Clover: "Miss Fortune Sisters",
  Coin: "Miss Fortune Sisters",
  James: "Jessie & James",
  Jessie: "Jessie & James",
};

function editDistance(x, y) {
  if (Math.abs(x.length - y.length) > 2) return 3;
  const row = Array.from({ length: y.length + 1 }, (_, i) => i);
  for (let i = 1; i <= x.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= y.length; j++) {
      const temp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (x[i - 1] === y[j - 1] ? 0 : 1));
      prev = temp;
    }
  }
  return row[y.length];
}

function nameSimilar(a, b) {
  const left = NAME_ALIASES[a] ?? a;
  const right = NAME_ALIASES[b] ?? b;
  const x = norm(left);
  const y = norm(right);
  if (!x || !y) return false;
  if (x === y) return true;
  // "Morpeko V-UNION [top right]" matches "Morpeko V-UNION";
  // "Team Galactic's Invention G-105 Poké Turn" matches "Poké Turn".
  if (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x))) return true;
  // Small typo allowance (Amoongus / Amoonguss, Cincinno / Cinccino).
  return Math.min(x.length, y.length) >= 6 && editDistance(x, y) <= 2;
}

const matchCache = new Map();
function matchItem(item) {
  const cacheKey = `${item.set}|${item.no}|${item.name}`;
  if (matchCache.has(cacheKey)) return matchCache.get(cacheKey);
  const result = matchItemUncached(item);
  matchCache.set(cacheKey, result);
  return result;
}

function matchItemUncached(item) {
  const cands = setCandidates(item.set);
  if (!cands.length) return null;
  const rawNo = String(item.no ?? "");
  const cleanNo = bareNumber(rawNo);
  const itemDigits = digits(rawNo);
  for (const set of cands) {
    const rows = cardsBySet.get(set.id) ?? [];
    // Exact number first.
    const exact = rows.filter((row) => {
      const rowNo = String(row[1]);
      return rowNo === rawNo || rowNo.toLowerCase() === rawNo.toLowerCase() || bareNumber(rowNo) === cleanNo;
    });
    const exactNamed = exact.filter((row) => nameSimilar(row[2], item.name));
    if (exactNamed.length === 1) return `${set.id}-${exactNamed[0][1]}`;
    if (exact.length === 1 && (!item.name || nameSimilar(exact[0][2], item.name))) return `${set.id}-${exact[0][1]}`;
    if (itemDigits) {
      const numberHits = rows.filter((row) => digits(row[1]) === itemDigits);
      const named = numberHits.filter((row) => nameSimilar(row[2], item.name));
      if (named.length === 1) return `${set.id}-${named[0][1]}`;
      if (named.length > 1) {
        // Prefer the shortest number (XY177 over XY177a).
        const pick = named.slice().sort((a, b) => String(a[1]).length - String(b[1]).length)[0];
        return `${set.id}-${pick[1]}`;
      }
    }
    // Cards without a printed number in Card Cameos, or a number that moved:
    // match by name inside the same set when it is the only card with that name.
    const nameHits = rows.filter((row) => nameSimilar(row[2], item.name));
    if (nameHits.length === 1) return `${set.id}-${nameHits[0][1]}`;
    if (nameHits.length > 1) {
      const exactName = nameHits.filter((row) => norm(row[2]) === norm(item.name));
      if (exactName.length === 1) return `${set.id}-${exactName[0][1]}`;
      const numberHit = nameHits.filter((row) => digits(row[1]) === itemDigits);
      if (itemDigits && numberHit.length === 1) return `${set.id}-${numberHit[0][1]}`;
    }
  }
  return null;
}

/* --------------------------------------------------------- species by dex */

// Page names use forms ("Mega Charizard X", "Alolan Raichu", "Origin Forme
// Giratina"). The app counts every form under its National Dex number.
const DEX_ALIASES = {
  amoongus: 591,
  eelekross: 604,
  ogerpon: 1017,
  ariameloetta: 648,
  pirouettemeloetta: 648,
  originformegiratina: 487,
  skyformeshaymin: 492,
  dronerotom: 479,
  rotomphone: 479,
  rotomdex: 479,
  rotombike: 479,
  rotomi: 479,
};

const dexByName = new Map();
const VA_RE = /[-\s]+(GX|EX|ex|V|VMAX|VSTAR|V-UNION|BREAK|Star|LV\.X|Prime|LEGEND|δ)\b.*$/i;
const FORM_TAIL_RE = /\s+(ex|EX|GX|V|VMAX|VSTAR|BREAK|Star|Prism Star|δ)$/i;
const FORM_HEAD_RE =
  /^(Alolan|Galarian|Hisuian|Paldean|Dark|Light|Shining|Mega|Primal|Radiant|Detective|Origin Forme|Altered Forme|Team Rocket's|Team Aqua's|Team Magma's)\s+/i;
for (const row of catalog.cards) {
  if (!row[7]) continue;
  for (const dex of String(row[7]).split("|").map(Number)) {
    let base = String(row[2]);
    for (let i = 0; i < 3; i++) {
      base = base.replace(VA_RE, "").replace(FORM_TAIL_RE, "").replace(FORM_HEAD_RE, "").trim();
    }
    for (const name of [row[2], base]) {
      const key = norm(name);
      if (key && !dexByName.has(key)) dexByName.set(key, dex);
    }
  }
}

function pageDex(pageName) {
  let name = pageName.replace(/ Cameo Cards$/i, "").trim();
  // norm() drops the gender symbols, so Nidoran♀ and Nidoran♂ need a direct map.
  if (/^Nidoran\s*♀$/i.test(name)) return 29;
  if (/^Nidoran\s*♂$/i.test(name)) return 32;
  const direct = norm(name);
  if (dexByName.has(direct)) return dexByName.get(direct);
  if (DEX_ALIASES[direct]) return DEX_ALIASES[direct];
  let base = name
    .replace(/^(Mega|Gigantamax|Alolan|Galarian|Hisuian|Paldean|Origin Forme|Sky Forme|Therian|Incarnate|Primal|Crowned|Ultra|Eternal|Black)\s+/i, "")
    .replace(/\s+[XY]$/i, "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+(10%|50%|Complete|Cell|Core)$/i, "")
    .trim();
  const key = norm(base);
  if (dexByName.has(key)) return dexByName.get(key);
  if (DEX_ALIASES[key]) return DEX_ALIASES[key];
  return null;
}

/* --------------------------------------------------------------- parse */

const files = (await readdir(PAGES)).filter((name) => name.endsWith(".html"));
const pokemonCameos = new Map();
const trainerCameos = {};
const unmatchedSpecies = [];
const unmatchedItems = new Map();
let pokemonEntries = 0;
let trainerEntries = 0;
let matchedEntries = 0;
let droppedPrimary = 0;

for (const file of files) {
  const html = await readFile(`${PAGES}/${file}`, "utf8");
  const slug = file.replace(/^_/, "").replace(/\.html$/, "");
  const isTrainer = slug.startsWith("trainers_");
  const heading = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) ?? [])[1] ?? "";
  const pageName = decodeEntities(
    heading
      .replace(/<span[^>]*class="[^"]*\bini\b[^"]*"[^>]*>[\s\S]*?<\/span>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
  const items = [...html.matchAll(/<li class="snap"[^>]*data-c="([^"]+)"/g)]
    .map((match) => {
      try {
        return JSON.parse(decodeEntities(match[1]));
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  if (!isTrainer) {
    const dex = pageDex(pageName);
    if (!dex) {
      unmatchedSpecies.push(`${slug} -> ${pageName}`);
      continue;
    }
    pokemonEntries += items.length;
    let keys = pokemonCameos.get(dex);
    if (!keys) pokemonCameos.set(dex, (keys = new Set()));
    for (const item of items) {
      const key = matchItem(item);
      if (!key) {
        const list = unmatchedItems.get(item.set) ?? [];
        if (list.length < 6) list.push(`${item.name} #${item.no}`);
        unmatchedItems.set(item.set, list);
        continue;
      }
      matchedEntries++;
      if (keyToDex.get(key)?.includes(dex)) {
        droppedPrimary++;
        continue;
      }
      keys.add(key);
    }
  } else {
    const pageTrainerName = pageName.replace(/ Cameo Cards$/i, "").trim();
    const name = TRAINER_ALIASES[pageTrainerName] ?? pageTrainerName;
    trainerEntries += items.length;
    let keys = trainerCameos[name];
    if (!keys) keys = trainerCameos[name] = [];
    const seen = new Set(keys);
    for (const item of items) {
      const key = matchItem(item);
      if (!key) {
        const list = unmatchedItems.get(item.set) ?? [];
        if (list.length < 6) list.push(`${item.name} #${item.no}`);
        unmatchedItems.set(item.set, list);
        continue;
      }
      matchedEntries++;
      if (!seen.has(key)) {
        seen.add(key);
        keys.push(key);
      }
    }
    if (!keys.length) delete trainerCameos[name];
  }
}

const sortedPokemon = {};
for (const dex of [...pokemonCameos.keys()].sort((a, b) => a - b)) {
  const keys = [...pokemonCameos.get(dex)].sort();
  if (keys.length) sortedPokemon[String(dex)] = keys;
}
const sortedTrainers = {};
for (const name of Object.keys(trainerCameos).sort((a, b) => a.localeCompare(b))) {
  const keys = trainerCameos[name].sort();
  if (keys.length) sortedTrainers[name] = keys;
}

await mkdir("scripts/data", { recursive: true });
await writeFile(OUT_POKEMON, JSON.stringify(sortedPokemon, null, 1) + "\n");
await writeFile(OUT_TRAINERS, JSON.stringify(sortedTrainers, null, 1) + "\n");

const uniqueCards = new Set(Object.values(sortedPokemon).flat());
console.log(`Pokémon pages: ${Object.keys(sortedPokemon).length} dex with cameos, ${uniqueCards.size} unique cameo cards, ${pokemonEntries} entries, matched ${matchedEntries}`);
console.log(`Trainer pages: ${Object.keys(sortedTrainers).length} characters with cameo cards`);
console.log(`Dropped primary cards: ${droppedPrimary}`);
console.log(`Unmatched species pages: ${unmatchedSpecies.length}`, unmatchedSpecies.slice(0, 20));
console.log(`Unmatched items by set:`);
for (const [set, list] of [...unmatchedItems.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 25)) {
  console.log(`  ${set}: ${list.length}${list.length ? " e.g. " + list.join("; ") : ""}`);
}
