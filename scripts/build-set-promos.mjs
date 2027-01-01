// Builds src/lib/set-promos.json: the promo cards that belong to each set.
//
// Source: the Bulbapedia promo set pages. Each promo card row names the product
// it came in. A promo is a set promo when that product name starts with the
// expansion name (such as "Paldea Evolved Build & Battle Box", "30th
// Celebration Elite Trainer Box" or "Evolving Skies Three Pack Blister"), or
// puts the expansion name right before a blister or Battle Deck word. This
// keeps the whole era promo set out of a set list. Event, league, tin and
// collection box promos without an expansion name stay out of every set. The
// 30th First Partner Illustration Collection promos join 30th Celebration.
// When a set has the same name as its series (Sword & Shield, Sun & Moon),
// series-wide collector products such as the Ultra-Premium Collection, Elite
// Trainer Box Plus, Figure Collection and Trainer Kit are not counted as its
// set promos.
//
// The map was spot-checked against CardCorpus promo product lists
// (pokemon.cardcorpus.com), TCGCharts, pokemon.com product pages and Binderforge.
//
// Run with: node scripts/build-set-promos.mjs
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const OUT = "src/lib/set-promos.json";
const CACHE = ".cache/set-promos";
const HEADERS = { "user-agent": "master-set-helper/1.0 (personal collection tracker)" };

// The catalog promo sets and their Bulbapedia card list pages.
const PROMO_PAGES = {
  basep: "Wizards_Black_Star_Promos_(TCG)",
  np: "Nintendo_Black_Star_Promos_(TCG)",
  dpp: "DP_Black_Star_Promos_(TCG)",
  hsp: "HGSS_Black_Star_Promos_(TCG)",
  bwp: "BW_Black_Star_Promos_(TCG)",
  xyp: "XY_Black_Star_Promos_(TCG)",
  smp: "SM_Black_Star_Promos_(TCG)",
  swshp: "SWSH_Black_Star_Promos_(TCG)",
  svp: "SVP_Black_Star_Promos_(TCG)",
  mep: "MEP_Black_Star_Promos_(TCG)",
};

// Product kinds that can follow the set name in a product that does not start
// with it, such as "Espeon ex 30th Celebration Battle Deck" or "Pixel Cosmos
// Holo Delta Reign Single Pack Blister".
const PRODUCT_WORDS = ["single pack blister", "three pack blister", "triple pack blister", "battle deck"];

// Products that carry the series name, not a single set name, when a base set
// shares the series name. They stay out of the base set list.
const SERIES_WIDE_PRODUCT_WORDS = [
  "ultra premium collection",
  "elite trainer box plus",
  "figure collection",
  "trainer kit",
];

// Bulbapedia groups the V-UNION product names on the SWSH promo list, so the
// set name does not appear in the Promotion cell. Professor Burnet SWSH167 came
// in the Celebrations Pikachu V-UNION collections and in the Crown Zenith
// Premium Playmat Collection—Morpeko V-UNION (pokemon.com product pages).
const EXTRA_SET_IDS = {
  "swshp-SWSH167": ["cel25", "swsh12pt5"],
};

// The 30th First Partner Illustration Collection promos (MEP 037 to 063) came
// with the 30th Celebration card sets. Bulbapedia names only the collection
// series, so add them to 30th Celebration by hand.
for (let number = 37; number <= 63; number += 1) {
  EXTRA_SET_IDS[`mep-${number}`] = ["me55"];
}

const catalog = JSON.parse(await readFile("public/data/catalog.json", "utf8"));
const setById = new Map(catalog.sets.map((set) => [set.id, set]));
const setByIndex = new Map(catalog.sets.map((set) => [set.index, set]));

async function page(id, title) {
  const path = `${CACHE}/${id}.html`;
  if (existsSync(path)) return readFile(path, "utf8");
  const res = await fetch(`https://bulbapedia.bulbagarden.net/wiki/${title}`, { headers: HEADERS });
  if (!res.ok) throw new Error(`Bulbapedia ${title}: HTTP ${res.status}`);
  const html = await res.text();
  await mkdir(CACHE, { recursive: true });
  await writeFile(path, html);
  return html;
}

function cellText(html) {
  return html
    .replace(/<br\s*\/?>/gi, " | ")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#0?39;/g, "'")
    .replace(/&#160;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Promo number with leading zeros removed, such as SWSH006 to SWSH6 or SM30a. */
function promoNumber(value) {
  const match = /^([A-Za-z]*)0*(\d+)([A-Za-z]*)$/.exec(String(value).trim());
  if (!match) return null;
  return `${match[1].toUpperCase()}${Number(match[2])}${match[3].toLowerCase()}`;
}

/** Lowercase words only, so punctuation and accents do not block a name match. */
function words(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['\u2019]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The real sets a promo product can name. Promo sets themselves are not targets.
const promoIds = new Set(Object.keys(PROMO_PAGES));
const targets = catalog.sets
  .filter((set) => !promoIds.has(set.id) && !/promo/i.test(set.name))
  .map((set) => {
    const phrase = words(set.name);
    return {
      set,
      phrase,
      baseSet: phrase === words(set.series),
      mid: PRODUCT_WORDS.map((kind) => new RegExp(`(^| )${escapeRegExp(phrase)} ${kind}( |$)`)),
    };
  })
  .filter((entry) => entry.phrase);

function namesSet(segment, target) {
  if (target.baseSet && SERIES_WIDE_PRODUCT_WORDS.some((kind) => segment.includes(kind))) return false;
  if (segment === target.phrase || segment.startsWith(`${target.phrase} `)) return true;
  return target.mid.some((pattern) => pattern.test(segment));
}

const promoCards = new Map();
for (const row of catalog.cards) {
  const set = setByIndex.get(row[0]);
  if (!set || !PROMO_PAGES[set.id]) continue;
  const number = promoNumber(row[1]);
  if (!number) continue;
  promoCards.set(`${set.id}:${number}`, {
    key: `${set.id}-${row[1]}`,
    order: promoCards.size,
  });
}

const promosBySet = new Map();
const placed = new Set();
const usedOverrides = new Set();
let unmatched = 0;

for (const [promoSetId, title] of Object.entries(PROMO_PAGES)) {
  const promoSet = setById.get(promoSetId);
  if (!promoSet) throw new Error(`Promo set ${promoSetId} is not in the catalog`);
  const setTargets = targets.filter((target) => target.set.series === promoSet.series);
  const html = await page(promoSetId, title);
  const rows = [...html.matchAll(/<tr[\s>][\s\S]*?<\/tr>/g)].map((match) => match[0]);
  for (const row of rows) {
    const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((match) => cellText(match[1]));
    if (cells.length < 3) continue;
    const number = promoNumber(cells[0]);
    const card = number ? promoCards.get(`${promoSetId}:${number}`) : null;
    if (!card) continue;
    // Each product in the promotion cell is its own entry, split at the line
    // breaks Bulbapedia puts between them. A product marked as another-language
    // only, such as "(Portuguese only)", does not belong in the English list.
    const segments = cells[cells.length - 1]
      .split(" | ")
      .map(words)
      .filter((segment) => segment && !segment.endsWith(" only"));
    let hits = setTargets.filter((target) => segments.some((segment) => namesSet(segment, target)));
    // A longer set name wins over a shorter name inside it (Base Set 2 over
    // Base Set, for example).
    hits = hits.filter(
      (target) => !hits.some((other) => other !== target && other.phrase.includes(target.phrase)),
    );
    const setIds = new Set(hits.map((hit) => hit.set.id));
    for (const setId of EXTRA_SET_IDS[card.key] ?? []) {
      const extraSet = setById.get(setId);
      if (!extraSet) throw new Error(`Set ${setId} for ${card.key} is not in the catalog`);
      if (extraSet.series !== promoSet.series) {
        throw new Error(`Set ${setId} for ${card.key} is not in the ${promoSet.series} series`);
      }
      setIds.add(setId);
      usedOverrides.add(card.key);
    }
    if (!setIds.size) {
      unmatched += 1;
      continue;
    }
    for (const setId of setIds) {
      const list = promosBySet.get(setId) ?? [];
      list.push(card);
      promosBySet.set(setId, list);
      placed.add(`${setId}:${card.key}`);
    }
  }
}

for (const key of Object.keys(EXTRA_SET_IDS)) {
  if (!usedOverrides.has(key)) throw new Error(`Override ${key} did not match a promo card in the catalog`);
}

const cardByKey = new Map([...promoCards.values()].map((card) => [card.key, card]));
const out = {};
for (const set of catalog.sets) {
  const list = promosBySet.get(set.id);
  if (!list?.length) continue;
  out[set.id] = [...new Set(list)].sort((a, b) => a.order - b.order).map((card) => card.key);
}

for (const [setId, keys] of Object.entries(out)) {
  if (!setById.has(setId)) throw new Error(`Mapped set ${setId} is not in the catalog`);
  for (const key of keys) {
    if (!cardByKey.has(key)) throw new Error(`Mapped card ${key} is not in the catalog`);
  }
}

await writeFile(OUT, `${JSON.stringify(out, null, 2)}\n`);

console.log(`Set promos: ${Object.keys(out).length} sets, ${placed.size} promo cards placed, ${unmatched} promo rows without a set product`);
