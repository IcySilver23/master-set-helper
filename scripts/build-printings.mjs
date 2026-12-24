// Builds public/data/printings.json: every printing TCGplayer lists for each
// card, such as Cosmos Holo, Cracked Ice Holo, Poke Ball Reverse Holo,
// Prerelease and Staff stamps, and Shadowless Base Set cards.
//
// Source: TCGCSV, the free daily copy of TCGplayer products and prices, plus a
// few recorded printings TCGplayer does not list. Run after a catalog update:
// npm run printings
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import {
  PRINTING_EXTRAS,
  PRINTING_LABELS,
  SUBTYPE_KINDS,
  eraHoloKind,
  pinnedPrintingsForSet,
  specialPrinting,
} from "./printing-kinds.mjs";

const API = "https://tcgcsv.com/tcgplayer/3";
const CACHE = ".cache/tcgcsv";
const OUT = "public/data/printings.json";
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

async function groupData(groupId) {
  mkdirSync(CACHE, { recursive: true });
  const path = `${CACHE}/${groupId}.json`;
  if (existsSync(path)) return JSON.parse(readFileSync(path, "utf8"));
  const products = (await getJson(`/${groupId}/products`))?.results ?? [];
  await sleep(WAIT);
  const prices = (await getJson(`/${groupId}/prices`))?.results ?? [];
  await sleep(WAIT);
  const data = { products, prices };
  if (products.length || prices.length) writeFileSync(path, JSON.stringify(data));
  return data;
}

async function groupsList() {
  mkdirSync(CACHE, { recursive: true });
  const path = `${CACHE}/groups.json`;
  const data = await getJson("/groups");
  const list = data?.results ?? [];
  if (list.length) {
    writeFileSync(path, JSON.stringify(list));
    return list;
  }
  if (existsSync(path)) {
    const old = JSON.parse(readFileSync(path, "utf8"));
    return Array.isArray(old) ? old : old.results ?? [];
  }
  throw new Error("The set list did not load. Try again later.");
}

const catalog = JSON.parse(readFileSync("public/data/catalog.json", "utf8"));

// The TCGplayer set each catalog set reads. Same map as build-reverse.mjs.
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
// Groups that hold alternate printings of cards from many sets.
const EXTRA_GROUPS = [1938, 1539, 1840, 2289];
const EXTRA_FOR_SET = { svp: [23520], base1: [1663] };
const PRODUCT_OVERRIDE = {
  "mep-28": 681244,
  "mep-Museum": 678659,
  "base1-8": 42425,
  "xyp-XY176": 199330,
  "smp-SM219": 201943,
};
const SUBSET = ["radiantcollection", "shinyvault", "trainergallery", "galariangallery", "classiccollection"];
const FIRST_EDITION_SERIES = new Set(["Base", "Gym", "Neo"]);
const NO_FIRST_EDITION = new Set(["base4", "base6"]);
const PROMO_SET = /promo|promotional|league|prerelease|mcdonald/i;
const PROMO_IDS = /^(smp|svp|swshp|xyp|bwp|dpp|hsp|np|basep|bp|mep)$/;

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
const validKeys = new Set();
const rarityByKey = new Map();
for (const row of catalog.cards) {
  const setId = setIdOfIndex.get(row[0]);
  if (!setId) continue;
  const key = `${setId}-${row[1]}`;
  validKeys.add(key);
  rarityByKey.set(key, String(row[5] ?? ""));
  const list = cardsBySet.get(setId) ?? [];
  list.push({ key, number: String(row[1]), name: String(row[2] ?? ""), rarity: String(row[5] ?? "") });
  cardsBySet.set(setId, list);
}

// Curated reverse holo gaps from reverse.json are kept in the full list.
const reverse = existsSync("public/data/reverse.json")
  ? JSON.parse(readFileSync("public/data/reverse.json", "utf8"))
  : {};
const reverseBySet = new Map(Object.entries(reverse.sets ?? {}).map(([id, numbers]) => [id, new Set(numbers)]));

const normNumber = (value) => String(value ?? "").trim().replace(/^([A-Za-z]*?)0+(?=\d)/, "$1");
const KIND_ORDER = [
  "normal",
  "holofoil",
  "reverse",
  "firstEdition",
  "shadowless",
  "nonHolo",
  "cosmos",
  "crackedIce",
  "tinsel",
  "waterWeb",
  "lineHolo",
  "starless",
  "waveFoil",
  "pokeBall",
  "masterBall",
  "energyPattern",
  "friendBall",
  "loveBall",
  "quickBall",
  "duskBall",
  "anniversaryReverse",
  "noEReader",
  "peelable",
  "redCheeks",
  "blackDot",
  "prerelease",
  "prereleaseStaff",
  "prereleaseKit",
  "staff",
  "center",
  "stamp",
  "league",
  "leagueCup",
  "leagueChallenge",
  "championship",
  "championshipStaff",
  "worlds",
  "diamondPearlStamp",
  "goldenSnowflake",
  "perfectOrderStamp",
  "asiaPromoStamp",
  "playStamp",
  "gymStamp",
  "jumbo",
  "worlds2009StephenSilvestro",
  "worlds2009TsubasaNakamura",
  "worlds2010MychaelBryan",
  "worlds2010YutaKomatsuda",
  "pikachuStamp6",
  "pikachuStamp14",
  "pikachuStamp20",
  "pikachuStamp28",
  "pikachuStamp37",
  "pikachuStamp41",
  "pikachuStamp45",
  "pikachuStamp47",
  "pikachuStamp53",
];
const kindOrder = (kind) => {
  const index = KIND_ORDER.indexOf(kind);
  return index < 0 ? KIND_ORDER.length : index;
};

const printings = {};
const report = { noGroup: [], noProducts: [], missingPinned: [], unknown: new Set(), cards: 0, kinds: {} };
const EMPTY = new Set();

for (const set of catalog.sets) {
  const setGroups = groupsOf(set);
  if (!setGroups.length) {
    report.noGroup.push(set.id);
    continue;
  }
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

  const setCards = cardsBySet.get(set.id) ?? [];
  const cardByKey = new Map(setCards.map((card) => [card.key, card]));
  const cardsByBase = new Map();
  for (const card of setCards) {
    const base = baseOf(normNumber(card.number));
    const list = cardsByBase.get(base) ?? [];
    list.push(card);
    cardsByBase.set(base, list);
  }
  for (const list of cardsByBase.values()) {
    list.sort((a, b) => a.number.length - b.number.length || a.number.localeCompare(b.number));
  }

  // Subtypes from TCGplayer prices, keyed by product.
  const subtypesByProduct = new Map();
  for (const price of prices) {
    const kind = SUBTYPE_KINDS[String(price.subTypeName ?? "").trim().toLowerCase()];
    if (!kind) continue;
    const list = subtypesByProduct.get(price.productId) ?? new Set();
    list.add(kind);
    subtypesByProduct.set(price.productId, list);
  }

  const add = (key, kind) => {
    if (!kind) return;
    (printings[key] ??= new Set()).add(kind);
  };
  // TCGplayer calls every standard holo "Holofoil". The era table gives the
  // Cosmos Holo era cards their real finish, and drops rows for cards that
  // have no holo printing.
  const addFinish = (card, kind) =>
    add(card.key, kind === "holofoil" ? eraHoloKind(set, card, kind) : kind);

  const mapped = new Set();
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
    const exact = named.find((card) => normNumber(card.number).toLowerCase() === number.toLowerCase());
    const card = exact ?? named[0] ?? (!extra && candidates.length === 1 ? candidates[0] : null);
    if (!card || mapped.has(`${card.key}|${product.productId}`)) continue;
    mapped.add(`${card.key}|${product.productId}`);

    const special = specialPrinting(product.name);
    const subtypes = subtypesByProduct.get(product.productId) ?? EMPTY;
    if (special) {
      add(card.key, special);
      // A special product can still bring the base card's shadowless status,
      // such as Pikachu (Red Cheeks) in Base Set (Shadowless).
    } else if (subtypes.size) {
      for (const kind of subtypes) addFinish(card, kind);
    } else {
      // No price row and no special mark: the usual finish guess fills it in.
      const rarity = rarityByKey.get(card.key) ?? "";
      const base =
        rarity &&
        !/^(common|uncommon|rare|promo)$/i.test(rarity) &&
        /holo|rare|ultra|illustration|hyper|amazing|radiant|shiny|ace spec|vmax|vstar|v union|gx|\bex\b|prime|legend|break|prism|classic/i.test(
          rarity,
        );
      addFinish(card, base ? "holofoil" : "normal");
    }

    // Base Set (Shadowless) products carry both 1st Edition and Unlimited
    // prices; Unlimited shadowless is an extra printing beyond the 1st Edition
    // slot.
    if (product.groupId === 1663) {
      const hasUnlimited = prices.some(
        (price) =>
          price.productId === product.productId && /^unlimited/i.test(String(price.subTypeName ?? "")),
      );
      if (hasUnlimited) add(card.key, "shadowless");
    }
  }

  // Pinned products keep their own printing list.
  for (const [key, id] of Object.entries(PRODUCT_OVERRIDE)) {
    if (!key.startsWith(`${set.id}-`)) continue;
    const product = productById.get(id);
    if (!product) continue;
    const special = specialPrinting(product.name);
    if (special) add(key, special);
    else {
      const subtypes = subtypesByProduct.get(id) ?? EMPTY;
      const card = cardByKey.get(key);
      for (const kind of subtypes) {
        if (card) addFinish(card, kind);
        else add(key, kind);
      }
    }
  }

  // Extra printings kept in another TCGplayer group, tied to one card and
  // printing kind each.
  for (const { key, kind, productId, groupId } of pinnedPrintingsForSet(set.id)) {
    if (!validKeys.has(key)) {
      report.missingPinned.push(`${key} ${productId} (unknown card)`);
      continue;
    }
    const data = await cachedGroup(groupId);
    if (!data.products.some((product) => product.productId === productId)) {
      report.missingPinned.push(`${key} ${productId} (group ${groupId})`);
      continue;
    }
    add(key, kind);
  }
  for (const [key, kinds] of Object.entries(PRINTING_EXTRAS)) {
    if (!key.startsWith(`${set.id}-`)) continue;
    if (!validKeys.has(key)) {
      report.missingPinned.push(`${key} (unknown card)`);
      continue;
    }
    for (const kind of kinds) add(key, kind);
  }

  // First Edition existed for every card in these early sets. TCGplayer does
  // not list a 1st Edition price for a few of them, so keep the known rule.
  const firstEditionSet =
    FIRST_EDITION_SERIES.has(set.series) &&
    !NO_FIRST_EDITION.has(set.id) &&
    !PROMO_SET.test(set.name) &&
    !PROMO_IDS.test(set.id);
  if (firstEditionSet) {
    for (const card of cardsBySet.get(set.id) ?? []) add(card.key, "firstEdition");
  }

  // Curated reverse holo entries fill TCGplayer gaps. Cards whose reverse
  // holos are named patterns (Poke Ball, Energy Symbol, and so on) do not get
  // a plain Reverse Holo slot from the older list.
  const patternKinds = new Set([
    "pokeBall",
    "masterBall",
    "energyPattern",
    "friendBall",
    "loveBall",
    "quickBall",
    "duskBall",
  ]);
  for (const number of reverseBySet.get(set.id) ?? []) {
    const key = `${set.id}-${number}`;
    const kinds = printings[key];
    if (kinds && [...kinds].some((kind) => patternKinds.has(kind)) && !kinds.has("reverse")) continue;
    add(key, "reverse");
  }
}

// Keep known cards only and drop empty lists.
const cardsOut = {};
const usedLabels = new Set();
for (const key of Object.keys(printings).sort()) {
  if (!validKeys.has(key) || !printings[key].size) continue;
  const list = [...printings[key]].sort((a, b) => kindOrder(a) - kindOrder(b) || a.localeCompare(b));
  cardsOut[key] = list;
  for (const kind of list) {
    usedLabels.add(kind);
    report.kinds[kind] = (report.kinds[kind] || 0) + 1;
    if (!PRINTING_LABELS[kind]) report.unknown.add(kind);
  }
}
report.cards = Object.keys(cardsOut).length;

const labels = {};
for (const kind of [...new Set([...usedLabels, ...KIND_ORDER])].sort()) labels[kind] = PRINTING_LABELS[kind] ?? kind;
const today = new Date().toISOString().slice(0, 10);
mkdirSync("public/data", { recursive: true });
writeFileSync(OUT, JSON.stringify({ updated: today, labels, cards: cardsOut }));

console.log(`printings.json: ${report.cards} cards, ${usedLabels.size} printing kinds`);
if (report.noGroup.length) console.log(`sets with no TCGplayer group: ${report.noGroup.join(" ")}`);
if (report.noProducts.length) console.log(`sets with no products: ${report.noProducts.join(" ")}`);
if (report.missingPinned.length) console.log(`missing pinned printings: ${report.missingPinned.join(", ")}`);
console.log(
  "top kinds: " +
    Object.entries(report.kinds)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map(([kind, count]) => `${kind}=${count}`)
      .join(" "),
);
if (report.unknown.size) console.log(`kinds without a label: ${[...report.unknown].join(", ")}`);
