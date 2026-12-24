// TCGplayer product names and price subtypes, turned into this app's printing
// kinds. Shared by the printings list and the price builder so a Cosmos Holo
// slot and its price always use the same name.

export const SUBTYPE_KINDS = {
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

export const PRINTING_LABELS = {
  normal: "Normal",
  holofoil: "Holo",
  reverse: "Reverse Holo",
  firstEdition: "1st Edition",
  shadowless: "Shadowless",
  nonHolo: "Non-Holo",
  cosmos: "Cosmos Holo",
  crackedIce: "Cracked Ice Holo",
  tinsel: "Tinsel Holo",
  waterWeb: "Water Web Holo",
  lineHolo: "Line Holo",
  starless: "Starless Holo",
  waveFoil: "Wave Foil",
  pokeBall: "Poke Ball Reverse Holo",
  masterBall: "Master Ball Reverse Holo",
  energyPattern: "Energy Symbol Reverse Holo",
  friendBall: "Friend Ball Reverse Holo",
  loveBall: "Love Ball Reverse Holo",
  quickBall: "Quick Ball Reverse Holo",
  duskBall: "Dusk Ball Reverse Holo",
  anniversaryReverse: "30th Celebration Reverse Holo",
  noEReader: "No E-Reader",
  peelable: "Peelable Ditto",
  redCheeks: "Red Cheeks",
  blackDot: "Black Dot Error",
  prerelease: "Prerelease",
  prereleaseStaff: "Prerelease Staff",
  prereleaseKit: "Prerelease Kit Exclusive",
  staff: "Staff",
  center: "Pokémon Center Exclusive",
  stamp: "Stamped",
  league: "League Stamp",
  leagueCup: "League Cup",
  leagueChallenge: "League Challenge",
  championship: "Championship Stamp",
  championshipStaff: "Championship Staff",
  worlds: "Worlds Stamp",
  worlds2009StephenSilvestro: "2009 Worlds - Stephen Silvestro",
  worlds2009TsubasaNakamura: "2009 Worlds - Tsubasa Nakamura",
  worlds2010MychaelBryan: "2010 Worlds - Mychael Bryan",
  worlds2010YutaKomatsuda: "2010 Worlds - Yuta Komatsuda",
  diamondPearlStamp: "Diamond & Pearl Stamp",
  goldenSnowflake: "Golden Snowflake Stamp",
  perfectOrderStamp: "Perfect Order Stamp",
  playStamp: "Pokémon Play Stamp",
  gymStamp: "Pokémon Gym Stamp",
  asiaPromoStamp: "Asia Promo Stamp",
  jumbo: "Jumbo",
  pikachuStamp6: "Battle Academy #6 Pikachu Stamp",
  pikachuStamp14: "Battle Academy #14 Pikachu Stamp",
  pikachuStamp20: "Battle Academy #20 Pikachu Stamp",
  pikachuStamp28: "Battle Academy #28 Pikachu Stamp",
  pikachuStamp37: "Battle Academy #37 Pikachu Stamp",
  pikachuStamp41: "Battle Academy #41 Pikachu Stamp",
  pikachuStamp45: "Battle Academy #45 Pikachu Stamp",
  pikachuStamp47: "Battle Academy #47 Pikachu Stamp",
  pikachuStamp53: "Battle Academy #53 Pikachu Stamp",
  winner: "Winner",
  champion: "Champion",
  finalist: "Finalist",
  quarter: "Quarter-Finalist",
  semi: "Semi-Finalist",
  top8: "Top 8",
  top16: "Top 16",
  top32: "Top 32",
  first: "1st Place",
  second: "2nd Place",
  third: "3rd Place",
  fourth: "4th Place",
  participation: "Participation",
  thankyou: "Thank You",
};

// Extra printings that TCGplayer lists as products in another group. Each
// product ID is tied to its card and printing kind, so both builders agree on
// the slot and only these cards get the printing. The outer key is the
// TCGplayer group that holds the product.
export const EXTRA_PRODUCT_PRINTINGS = {
  1423: {
    213022: ["dp1-98", "championship"], // Shinx 98/130 (City Championships)
    233307: ["dp1-98", "championshipStaff"], // Shinx 98/130 (City Championships) [Staff]
    220758: ["dp1-52", "prerelease"], // Luxio 52/130 (Prerelease)
    242915: ["dp1-52", "prereleaseStaff"], // Luxio 52/130 (Prerelease) [Staff]
  },
  1539: {
    239498: ["dp1-52", "championship"], // Luxio 52/130 (State Championship Promo)
  },
  1528: {
    599965: ["sv6-68", "jumbo"], // Luxray ex 068/167 (Meddling Sparks Premium Collection)
  },
  2155: {
    153105: ["dp2-98", "goldenSnowflake"], // Shinx 98/123 (Countdown Calendar)
  },
  2175: {
    220665: ["dp1-98", "diamondPearlStamp"], // Shinx 98/130 [Diamond & Pearl] (Burger King)
  },
  2282: {
    479912: ["pl2-9", "worlds2009StephenSilvestro"],
    479911: ["pl2-9", "worlds2009TsubasaNakamura"],
    480075: ["pl2-9", "worlds2010MychaelBryan"],
    480076: ["pl2-9", "worlds2010YutaKomatsuda"],
    479914: ["pl2-109", "worlds2009StephenSilvestro"],
    479913: ["pl2-109", "worlds2009TsubasaNakamura"],
    480077: ["pl2-109", "worlds2010MychaelBryan"],
    480078: ["pl2-109", "worlds2010YutaKomatsuda"],
  },
  2374: {
    234727: ["swsh5-46", "cosmos"], // Shinx 046/163 (Cosmos Holo)
    549291: ["sv2-71", "cosmos"], // Luxray 071/193 (Cosmos Holo)
    685560: ["me3-28", "perfectOrderStamp"], // Luxray 028/088 (Perfect Order Stamped)
  },
  22880: {
    542319: ["sv2-71", "playStamp"], // Luxray 071/193 (Prize Pack Series)
  },
  3051: {
    268225: ["swsh8-91", "pikachuStamp6"],
    268226: ["swsh8-91", "pikachuStamp20"],
    268227: ["swsh8-91", "pikachuStamp41"],
    268228: ["swsh8-91", "pikachuStamp45"],
    268207: ["swsh8-92", "pikachuStamp14"],
    268208: ["swsh8-92", "pikachuStamp37"],
    268209: ["swsh8-92", "pikachuStamp53"],
    268210: ["swsh8-93", "pikachuStamp28"],
    268211: ["swsh8-93", "pikachuStamp47"], // product name says 096/264, the card is 093/264
  },
};

// Real printings that TCGplayer does not list as products, so they have no
// TCGplayer market price. The price builder marks these kinds with 0 so the
// site shows no price for them instead of borrowing the base card's price.
export const PRINTING_EXTRAS = {
  "sv2-71": ["gymStamp"], // Luxray 071/193 (Pokémon Gym Stamp)
  "me3-28": ["asiaPromoStamp"], // Luxray 028/088 (Asia Promo Stamp)
};

/** The pinned extra printings for one set, as { groupId, productId, key, kind }. */
export function pinnedPrintingsForSet(setId) {
  const out = [];
  for (const [groupId, entries] of Object.entries(EXTRA_PRODUCT_PRINTINGS)) {
    for (const [productId, [key, kind]] of Object.entries(entries)) {
      if (key.startsWith(`${setId}-`)) {
        out.push({ groupId: Number(groupId), productId: Number(productId), key, kind });
      }
    }
  }
  return out;
}

const FINISHES = [
  [/^cosmos? holo(foil)?$/i, "cosmos"],
  [/cracked ice/i, "crackedIce"],
  [/^tinsel holo$/i, "tinsel"],
  [/^water web holo$/i, "waterWeb"],
  [/^line holo$/i, "lineHolo"],
  [/^starless holo$/i, "starless"],
  [/^wave foil$/i, "waveFoil"],
  [/^no e[- ]?reader$/i, "noEReader"],
  [/^peelable ditto$/i, "peelable"],
  [/^red cheeks$/i, "redCheeks"],
  [/black dot error/i, "blackDot"],
  [/^non[- ]?holo/i, "nonHolo"],
  [/^(battle arena deck|.*theme deck) exclusive$/i, "nonHolo"],
];

const EVENT_LABELS = {
  worlds: "Worlds",
  championship: "Championship",
  leagueChallenge: "League Challenge",
  leagueCup: "League Cup",
  league: "League",
};

const PLACEMENTS = [
  ["Staff", /^(?:\d{4}\s+)?staff$/i],
  ["Champion", /^(?:\d{4}\s+)?champion$/i],
  ["Winner", /^winner$/i],
  ["Finalist", /^(?:\d{4}\s+)?finalist$/i],
  ["SemiFinalist", /^(?:\d{4}\s+)?semi[ -]?finalist$/i],
  ["QuarterFinalist", /^(?:\d{4}\s+)?quarter[ -]?finalist$/i],
  ["Top8", /^(?:\d{4}\s+)?top (?:8|eight)$/i],
  ["Top16", /^(?:\d{4}\s+)?top (?:16|sixteen)$/i],
  ["Top32", /^(?:\d{4}\s+)?top (?:32|thirty-two|thirty two)$/i],
  ["First", /^1st place$/i],
  ["Second", /^2nd place$/i],
  ["Third", /^3rd place$/i],
  ["Fourth", /^4th place$/i],
  ["Participation", /^participation$/i],
  ["ThankYou", /^thank you$/i],
];
const PLACEMENT_LABELS = {
  Staff: "Staff",
  Champion: "Champion",
  Winner: "Winner",
  Finalist: "Finalist",
  SemiFinalist: "Semi-Finalist",
  QuarterFinalist: "Quarter-Finalist",
  Top8: "Top 8",
  Top16: "Top 16",
  Top32: "Top 32",
  First: "1st Place",
  Second: "2nd Place",
  Third: "3rd Place",
  Fourth: "4th Place",
  Participation: "Participation",
  ThankYou: "Thank You",
};
const PLACEMENT_KEYS = {
  Staff: "staff",
  Champion: "champion",
  Winner: "winner",
  Finalist: "finalist",
  SemiFinalist: "semi",
  QuarterFinalist: "quarter",
  Top8: "top8",
  Top16: "top16",
  Top32: "top32",
  First: "first",
  Second: "second",
  Third: "third",
  Fourth: "fourth",
  Participation: "participation",
  ThankYou: "thankyou",
};

const IGNORE = new Set(
  [
    "full art",
    "secret",
    "secret rare",
    "alternate full art",
    "alternate art secret",
    "delta species",
    "team plasma",
    "prime",
    "shiny",
    "special",
    "texture full art",
    "shiny full art",
    "secret shining",
    "full art promo",
    "promo",
    "holo common",
    "holo",
    "holofoil",
    "reverse holo",
    "30th celebration",
    "value pack",
    "ex deck tin",
    "target promo",
    "movie promo",
    "collection promo",
    "premium collection promo",
    "in-store event promo",
    "snap promo",
    "ex deck tin",
    "ex collector's tin",
    "ex collector's carry tin",
    "ex collector's window tins",
    "ex series collector's tin",
    "collector chest",
    "professor program",
  ].map((x) => x.toLowerCase()),
);

function tokensOf(name) {
  const out = [];
  for (const match of String(name ?? "").matchAll(/\(([^()]*)\)|\[([^\]]*)\]/g)) {
    out.push((match[1] ?? match[2]).trim());
  }
  return out;
}

/**
 * The special printing kind of a TCGplayer product, or null when the product
 * is a normal card whose finish comes from its price subtype.
 */
export function specialPrinting(productName) {
  const name = String(productName ?? "");
  const tokens = tokensOf(name);
  const finish = [];
  const patterns = [];
  const events = [];
  const placements = [];
  let prerelease = false;
  let stamp = false;
  let center = false;
  let reverse = false;
  let worldsCard = /champions festival/i.test(name);

  for (const raw of tokens) {
    const t = raw.trim();
    if (!t) continue;
    if (/^30th celebration$/i.test(t)) continue;
    if (/^reverse holo$/i.test(t)) {
      reverse = true;
      continue;
    }
    if (/^prerelease kit exclusive$/i.test(t)) {
      finish.push("prereleaseKit");
      continue;
    }
    if (/^pok[eé]mon center( exclusive| ny)?$/i.test(t)) {
      center = true;
      continue;
    }
    if (/^(?:\d{4}\s+)?(staff|prerelease staff)$/i.test(t)) {
      placements.push("Staff");
      if (/prerelease staff/i.test(t)) prerelease = true;
      continue;
    }
    if (/^prerelease$/i.test(t)) {
      prerelease = true;
      continue;
    }
    if (/^league cup$/i.test(t)) {
      events.push("leagueCup");
      continue;
    }
    if (/^league challenge$/i.test(t)) {
      events.push("leagueChallenge");
      continue;
    }
    if (/^(?:2014\s+)?(?:pokemon league|p[eé]mon league|league promo|league|e-league|play! pokemon(?: promo)?|pop tournament|battle road .*)$/i.test(t)) {
      events.push("league");
      continue;
    }
    if (/^(?:regional|national|state|city) championships?$|^regional (?:championship|stamp) promo$|^national championship promo$|^championship (?:series|promo)$|^(?:north america|europe|oceania|latin america) championships$|^(?:north america|europe) international championship$|^international challenge$|^arena cup championships$|^asia championship series .*$/i.test(t)) {
      events.push("championship");
      continue;
    }
    if (/^(?:worlds \d+|world championships \d+|\d{4} world championships)$/i.test(t)) {
      events.push("worlds");
      continue;
    }
    if (/^(?:stamped)$|(?:stamped|stamp rally|anniversary stamp)$/i.test(t)) {
      stamp = true;
      continue;
    }
    if (/energy symbol pattern$/i.test(t)) {
      patterns.push("energyPattern");
      continue;
    }
    const ball = /^(?:(.+?)\s+)?ball(?: pattern)?$/i.exec(t);
    if (ball && !/^poke?mon center$/i.test(t)) {
      const word = (ball[1] ?? "").trim();
      if (word) {
        patterns.push(word.toLowerCase().replace(/[^a-z0-9]+/g, "") + "Ball");
        continue;
      }
    }
    let hit = false;
    for (const [re, kind] of FINISHES) {
      if (re.test(t)) {
        finish.push(kind);
        hit = true;
        break;
      }
    }
    if (hit) continue;
    let placed = false;
    for (const [kind, re] of PLACEMENTS) {
      if (re.test(t)) {
        placements.push(kind);
        placed = true;
        break;
      }
    }
    if (placed) continue;
    // A bare year on a Champions Festival card marks the Worlds event.
    if (worldsCard && /^\d{4}$/.test(t)) {
      events.push("worlds");
      continue;
    }
    if (IGNORE.has(t.toLowerCase())) continue;
  }

  const anniversary = reverse && tokens.some((t) => /^30th celebration$/i.test(t));
  if (!finish.length && !patterns.length && !events.length && !placements.length && !prerelease && !stamp && !center && !anniversary) {
    return null;
  }
  if (anniversary) {
    // A 30th Celebration reverse holo is a different card finish from the
    // normal reverse holo of the same card.
    finish.push("anniversaryReverse");
  }
  if (worldsCard && !events.length) events.push("worlds");
  const event = events[0] ?? null;
  const placement = placements[0] ?? null;
  const finishKind = finish[0] ?? patterns[0] ?? null;

  let kind = null;
  if (finish.includes("anniversaryReverse")) {
    kind = finish[0];
  } else if (finishKind) {
    const extra = placements.filter((p) => p !== "Staff");
    const hasStaff = placements.includes("Staff");
    if (extra.length || hasStaff) {
      const mod = extra[0] ?? "Staff";
      kind = finishKind + mod;
      if (!PRINTING_LABELS[kind]) PRINTING_LABELS[kind] = `${PRINTING_LABELS[finishKind] ?? finishKind} (${PLACEMENT_LABELS[mod] ?? mod})`;
    } else {
      kind = finishKind;
    }
  } else if (event) {
    if (placement && placement !== "Staff") {
      kind = event + placement;
      PRINTING_LABELS[kind] ??= `${EVENT_LABELS[event]} ${PLACEMENT_LABELS[placement]}`;
    } else if (placement === "Staff") {
      kind = event + "Staff";
      PRINTING_LABELS[kind] ??= `${EVENT_LABELS[event]} Staff`;
    } else {
      kind = event;
    }
  } else if (placements.length) {
    const p = placements[0];
    if (p === "Staff" && prerelease) {
      kind = "prereleaseStaff";
      PRINTING_LABELS[kind] ??= "Prerelease Staff";
    } else if (p === "Staff") {
      kind = "staff";
    } else {
      kind = PLACEMENT_KEYS[p] ?? p.toLowerCase();
    }
  } else if (prerelease) {
    kind = "prerelease";
  } else if (stamp) {
    kind = "stamp";
  } else if (center) {
    kind = "center";
  }
  return kind;
}

/** All printing kinds for one TCGplayer price row. */
export function priceKind(productName, subTypeName) {
  const special = specialPrinting(productName);
  if (special) return special;
  return SUBTYPE_KINDS[String(subTypeName ?? "").trim().toLowerCase()] ?? null;
}

// From Base Set (Unlimited) through Call of Legends, TCGplayer calls the
// standard holo finish "Holofoil" even when the card has the Cosmos Holo
// pattern. These sets used Cosmos Holo for that slot. The exceptions below
// keep the real pattern of each card: Refractor, Sheen, Mirror, Cracked Ice,
// Starlight, and the cards TCGplayer lists under the wrong finish.
const COSMOS_SETS = new Set([
  "base4", "base5", "gym1", "gym2", "neo1", "neo2", "neo3", "neo4", "base6",
  "ecard1", "ecard2", "ecard3", "ex1", "ex2", "ex3", "np", "ex4", "tk1a", "tk1b",
  "ex5", "ex6", "pop1", "ex7", "ex8", "ex9", "ex10", "pop2", "ex11", "ex12",
  "tk2a", "tk2b", "pop3", "ex13", "ex14", "pop4", "ex15", "pop5", "ex16",
  "dp1", "dpp", "dp2", "pop6", "dp3", "dp4", "pop7", "dp5", "dp6", "pop8",
  "dp7", "pl1", "pop9", "pl2", "pl3", "pl4", "ru1", "hgss1", "hsp", "hgss2",
  "hgss3", "hgss4", "col1",
]);
const KEEP_HOLO_SETS = new Set([
  "base6", // Legendary Collection: Starlight Holofoil
  "ex15", // Dragon Frontiers: all holo rares are Refractor
]);
const EX13_COSMOS = new Set(["99", "100", "101", "103", "104", "111"]);
const EX14_HOLO = new Set(["2", "4", "6"]);
const EX16_HOLO = new Set(["103", "104", "105", "106", "107", "108"]);
const POP5_HOLO = new Set(["14", "15"]);
const RU1_HOLO = new Set(["1"]);
const EX5_ICE = new Set(["97", "98", "99"]);
const EX6_ICE = new Set(["114", "115", "116"]);
const HSP_ICE = new Set(["HGSS16", "HGSS17", "HGSS24", "HGSS25"]);
// POP Series 8 and 9 have a few Cracked Ice Holo cards mixed in with the
// Cosmos Holo cards. Luxio 8, Chimchar 12 and Croagunk 13 in POP 8, and Rotom
// 5 in POP 9, are Cracked Ice Holo; the other holo cards in those sets are Cosmos.
const POP8_ICE = new Set(["8", "12", "13"]);
const POP9_ICE = new Set(["5"]);
const COL1_HOLO = new Set(["88", "89", "90", "91", "92", "93", "94", "95"]);
const COL1_ICE = new Set(["34"]);
// Meditite 55/106: TCGplayer has a Holofoil row with no market price, but the
// card has no holo printing.
const NO_HOLO = new Set(["ex9-55"]);

/**
 * The real printing kind of a TCGplayer "Holofoil" finish for a card in the
 * Cosmos Holo era, or null when the card has no holo printing at all. Kinds
 * outside that era, and kinds other than "holofoil", come back unchanged.
 */
export function eraHoloKind(set, card, kind = "holofoil") {
  if (kind !== "holofoil") return kind;
  const id = String(set?.id ?? "");
  if (!COSMOS_SETS.has(id)) return kind;
  const number = String(card?.number ?? "");
  const rarity = String(card?.rarity ?? "");
  const key = card?.key ?? `${id}-${number}`;
  if (NO_HOLO.has(key)) return null;
  if (KEEP_HOLO_SETS.has(id)) return "holofoil";
  if (id === "neo4") return rarity === "Rare Shining" ? "holofoil" : "cosmos";
  if (id === "ex11") return rarity === "Rare Holo" ? "holofoil" : "cosmos";
  if (id === "ex13") return EX13_COSMOS.has(number) ? "cosmos" : "holofoil";
  if (id === "ex14") return EX14_HOLO.has(number) ? "holofoil" : "cosmos";
  if (id === "ex16") return EX16_HOLO.has(number) ? "holofoil" : "cosmos";
  if (id === "pop5") return POP5_HOLO.has(number) ? "holofoil" : "cosmos";
  if (id === "ru1") return RU1_HOLO.has(number) ? "holofoil" : "cosmos";
  if (id === "ex5") return EX5_ICE.has(number) ? "crackedIce" : "cosmos";
  if (id === "ex6") return EX6_ICE.has(number) ? "crackedIce" : "cosmos";
  if (id === "hsp") return HSP_ICE.has(number) ? "crackedIce" : "cosmos";
  if (id === "pop8") return POP8_ICE.has(number) ? "crackedIce" : "cosmos";
  if (id === "pop9") return POP9_ICE.has(number) ? "crackedIce" : "cosmos";
  if (id === "col1") {
    if (COL1_HOLO.has(number)) return "holofoil";
    if (COL1_ICE.has(number)) return "crackedIce";
    return "cosmos";
  }
  return "cosmos";
}
