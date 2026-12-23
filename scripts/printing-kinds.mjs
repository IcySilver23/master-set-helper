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
  prereleaseKit: "Prerelease Kit Exclusive",
  staff: "Staff",
  center: "Pokémon Center Exclusive",
  stamp: "Stamped",
  league: "League Stamp",
  leagueCup: "League Cup",
  leagueChallenge: "League Challenge",
  championship: "Championship Stamp",
  worlds: "Worlds Stamp",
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
