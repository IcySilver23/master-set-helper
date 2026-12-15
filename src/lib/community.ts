import type { ListRule, MasterList, Store } from "./types";
import { defaultConfig, makeId } from "./collection";

export interface CommunitySet {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  author: string;
  likes: number;
  accent: string;
  kind: MasterList["kind"];
  setId?: string;
  dex?: number[];
  names?: string[];
  series?: string[];
  rule?: ListRule;
  /** Card keys of a custom list. */
  keys?: string[];
  /** True for a built-in list made by the site, not by a user. */
  official?: boolean;
  /** True for a list a person uploaded, not a built-in shelf. */
  uploaded?: boolean;
  /** The user id of the person who uploaded the list, when known. */
  ownerId?: string;
}

/** The author name shown on lists the site made itself. */
export const OFFICIAL_AUTHOR = "Master Set Helper";

/** True when a typed author name would pass as the site itself. */
export function isReservedAuthor(name: string): boolean {
  return name.trim().replace(/\s+/g, " ").toLowerCase() === OFFICIAL_AUTHOR.toLowerCase();
}

const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);

export const COMMUNITY: CommunitySet[] = [
  {
    id: "community-kanto-151",
    title: "Kanto 151",
    subtitle: "Every Kanto Pokémon in the Scarlet & Violet era",
    description:
      "All 151 Kanto species from Scarlet & Violet sets, printing by printing. The 151 set and Paldean Fates do the heavy lifting, but every modern Kanto card counts.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 412,
    accent: "violet",
    kind: "species",
    dex: range(1, 151),
    series: ["Scarlet & Violet"],
  },
  {
    id: "community-eeveelutions",
    title: "Eeveelution Vault",
    subtitle: "Nine evolutions, every printing",
    description:
      "Eevee and all eight Eeveelutions across every era. Alt arts, ex cards, and the vintage Eevee promos all live here.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 289,
    accent: "bloom",
    kind: "species",
    dex: [133, 134, 135, 136, 196, 197, 470, 471, 700],
  },
  {
    id: "community-pikachu",
    title: "Pikachu, Every Era",
    subtitle: "The mascot in all his printings",
    description:
      "Base Set Pikachu through the latest special illustration rare. The classic single-species master set, and the one most binders start with.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 356,
    accent: "ember",
    kind: "species",
    dex: [25],
  },
  {
    id: "community-charizard",
    title: "Charizard Master Collection",
    subtitle: "Every Charizard card ever printed",
    description:
      "From Base Set to the newest Mega Evolution sets. The most hunted master set in the hobby, with the deepest list of variants.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 501,
    accent: "ember",
    kind: "species",
    dex: [6],
  },
  {
    id: "community-swsh-era",
    title: "Sword & Shield Era Masters",
    subtitle: "All 25 main and promo sets of the era",
    description:
      "The full Sword & Shield run, from Sword & Shield base through Crown Zenith and the Galarian Gallery. Follow the print run end to end.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 198,
    accent: "tide",
    kind: "era",
    series: ["Sword & Shield"],
  },
  {
    id: "community-sv-era",
    title: "Scarlet & Violet Era Masters",
    subtitle: "The modern era, every set",
    description:
      "Every Scarlet & Violet set so far, including the special sets and promos. Built to grow as new sets come out.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 233,
    accent: "violet",
    kind: "era",
    series: ["Scarlet & Violet"],
  },
  {
    id: "community-kanto-gym",
    title: "Kanto Gym Leaders",
    subtitle: "Brock, Misty, Sabrina and the rest",
    description:
      "Every Trainer card tied to the eight Kanto gym leaders, from the Gym Heroes era to modern full arts.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 142,
    accent: "moss",
    kind: "trainer",
    names: ["Brock", "Misty", "Lt. Surge", "Erika", "Koga", "Sabrina", "Blaine", "Giovanni"],
  },
  {
    id: "community-rainbow-rares",
    title: "Rainbow Rares",
    subtitle: "Every rainbow rare from Sun & Moon to today",
    description:
      "The rainbow secret rare of every set that has one. One shelf for the cards most collectors chase last.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 268,
    accent: "violet",
    kind: "recipe",
    rule: { rarity: "^Rare Rainbow$" },
  },
  {
    id: "community-radiant-collection",
    title: "Radiant Collection",
    subtitle: "The two mini sets inside Generations and Legendary Treasures",
    description:
      "Every RC-numbered card. These shiny mini sets came one per booster pack and sit apart from the main set numbers.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 176,
    accent: "bloom",
    kind: "recipe",
    rule: { sets: ["bw11", "g1"], number: "^RC" },
  },
  {
    id: "community-radiant-pokemon",
    title: "Radiant Pokémon",
    subtitle: "One Radiant card per set, from Astral Radiance on",
    description:
      "The silver-bordered Radiant cards. Each set had a small number of them, so the list stays short and sharp.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 154,
    accent: "ember",
    kind: "recipe",
    rule: { rarity: "^Radiant Rare$" },
  },
  {
    id: "community-trainer-galleries",
    title: "Trainer Galleries",
    subtitle: "The four Sword & Shield galleries",
    description:
      "Brilliant Stars through Silver Tempest. Every Trainer Gallery card that closed out a Sword & Shield set.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 189,
    accent: "tide",
    kind: "recipe",
    rule: { sets: ["swsh9tg", "swsh10tg", "swsh11tg", "swsh12tg"] },
  },
  {
    id: "community-shiny-vaults",
    title: "Shiny Vaults",
    subtitle: "Hidden Fates and Shining Fates, every shiny",
    description:
      "The two Shiny Vault mini sets in full. The shiny Charizard from Hidden Fates is the card most people stop at.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 241,
    accent: "violet",
    kind: "recipe",
    rule: { sets: ["sma", "swsh45sv"] },
  },
  {
    id: "community-special-illustration",
    title: "Special Illustration Rares",
    subtitle: "The full-art chase cards of the modern era",
    description:
      "Every Special Illustration Rare in the app, from Scarlet & Violet base set to the newest release. The art shelf.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 322,
    accent: "bloom",
    kind: "recipe",
    rule: { rarity: "^Special Illustration Rare$" },
  },
  {
    id: "community-ace-spec",
    title: "ACE SPEC Cards",
    subtitle: "The one-per-deck Trainer cards",
    description:
      "Every ACE SPEC Trainer, old and new. Each deck can hold only one, so these cards stay in demand.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 118,
    accent: "mono",
    kind: "recipe",
    rule: { rarity: "ace spec|rare ace" },
  },
  {
    id: "community-classic-collection",
    title: "Classic Collection",
    subtitle: "The reprint mini sets of Celebrations and the 30th set",
    description:
      "Both Classic Collections in one shelf. Base Set art on modern cards, with the original card numbers kept.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 205,
    accent: "moss",
    kind: "recipe",
    rule: { sets: ["cel25c", "me55c"] },
  },
  {
    id: "community-etb-promos",
    title: "ETB Promos",
    subtitle: "The card that came inside each Elite Trainer Box",
    description:
      "Sword & Shield and Scarlet & Violet boxes that held a promo card. Cards from boxes too new for the app wait until the next data update.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 231,
    accent: "tide",
    kind: "recipe",
    rule: {
      cards: [
        "swshp-SWSH050",
        "swshp-SWSH076",
        "swshp-SWSH077",
        "swshp-SWSH087",
        "swshp-SWSH144",
        "swshp-SWSH229",
        "swshp-SWSH291",
        "svp-13",
        "svp-14",
        "svp-27",
        "svp-44",
        "svp-51",
        "svp-65",
        "svp-66",
        "svp-75",
        "svp-97",
        "svp-98",
        "svp-123",
        "svp-129",
        "svp-141",
        "svp-159",
      ],
    },
  },
  {
    id: "community-first-partner",
    title: "30th First Partner Collection",
    subtitle: "The 27 starter promos of the 30th Celebration",
    description:
      "One trio for each of the nine regions, from Bulbasaur to Quaxly. These are the promo cards of the 30th Celebration card sets, numbered 037 to 063.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 164,
    accent: "moss",
    kind: "recipe",
    rule: { sets: ["mep"], number: "^(3[7-9]|[4-5][0-9]|6[0-3])$" },
  },
  {
    id: "community-gold-secrets",
    title: "Gold Secret Rares",
    subtitle: "The gold-bordered cards past the set number",
    description:
      "Every gold card from Black & White to today. The old sets call them Rare Secret, the new sets call them Hyper Rare.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 287,
    accent: "ember",
    kind: "recipe",
    rule: { rarity: "^(Rare Secret|Hyper Rare|Mega Hyper Rare)$", since: "2011-04-25" },
  },
  {
    id: "community-illustration-rares",
    title: "Illustration Rares",
    subtitle: "The full-art cards of the Scarlet & Violet era",
    description:
      "Every Illustration Rare in the app. The art cards that sit just past the set number in each modern set.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 341,
    accent: "bloom",
    kind: "recipe",
    rule: { rarity: "^Illustration Rare$" },
  },
  {
    id: "community-prism-stars",
    title: "Prism Stars",
    subtitle: "One prism card per Sun & Moon set",
    description:
      "Every Prism Star card, from Ultra Sun to Team Up. Each one goes to the discard pile when it leaves play.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 132,
    accent: "tide",
    kind: "recipe",
    rule: { rarity: "^Rare Prism Star$" },
  },
  {
    id: "community-shiny-pokemon",
    title: "Shiny Pokémon",
    subtitle: "Every shiny card, from Call of Legends on",
    description:
      "The shiny cards of the Shiny Vault sets and the shiny rares of the older eras, all on one shelf.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 258,
    accent: "violet",
    kind: "recipe",
    rule: { rarity: "shiny" },
  },
  {
    id: "community-amazing-rares",
    title: "Amazing Rares",
    subtitle: "The colourful trio of the Sword & Shield era",
    description:
      "Every Amazing Rare. These short sets gave one colourful card to each type.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 96,
    accent: "bloom",
    kind: "recipe",
    rule: { rarity: "^Amazing Rare$" },
  },
  {
    id: "community-level-x",
    title: "LV.X Cards",
    subtitle: "The Diamond & Pearl era upgrades",
    description:
      "Every LV.X card. They level up a Pokémon already in play, and they carry the big art of that era.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 143,
    accent: "mono",
    kind: "recipe",
    rule: { rarity: "lv\\.x$" },
  },
  {
    id: "community-prime",
    title: "Prime Cards",
    subtitle: "The strong cards of the HeartGold & SoulSilver era",
    description:
      "Every Prime card. The diamond pattern and the two attacks made these the chase cards of 2010 and 2011.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 118,
    accent: "moss",
    kind: "recipe",
    rule: { rarity: "^Rare Prime$" },
  },
  {
    id: "community-gold-star",
    title: "Gold Star Cards",
    subtitle: "The shining stars of the EX era",
    description:
      "Every Gold Star card, from EX Team Rocket Returns to Power Keepers. One star card came in a case of cards.",
    author: OFFICIAL_AUTHOR,
    official: true,
    likes: 304,
    accent: "ember",
    kind: "recipe",
    rule: { rarity: "^Rare Holo Star$" },
  },
];

export function listFromCommunity(set: CommunitySet): MasterList {
  return {
    id: makeId("community"),
    kind: set.kind,
    title: set.title,
    subtitle: set.subtitle,
    description: set.description,
    author: set.author,
    likes: set.likes,
    setId: set.setId,
    dex: set.dex,
    names: set.names,
    series: set.series,
    keys: set.keys,
    rule: set.rule,
    recipeId: set.id,
    official: set.official,
    exclude: [],
    config: defaultConfig(set.accent),
    createdAt: Date.now(),
  };
}

/** A shelf opened for a look, before it is added to the saved lists. */
export function shelfPreview(set: CommunitySet): MasterList {
  return { ...listFromCommunity(set), id: `preview:${set.id}`, createdAt: 0 };
}

/** The part of a list that other people need to see the list again. */
export function shelfPayload(list: MasterList): string {
  return JSON.stringify({
    kind: list.kind,
    setId: list.setId,
    dex: list.dex,
    names: list.names,
    series: list.series,
    keys: list.keys,
    rule: list.rule,
  });
}

/** An upload row turned into a shelf the app can preview and add. */
export function shelfFromUpload(row: {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  author: string;
  accent: string;
  payload: string;
  ownerId?: string;
}): CommunitySet | null {
  let data: Partial<CommunitySet>;
  try {
    data = JSON.parse(row.payload) as Partial<CommunitySet>;
  } catch {
    return null;
  }
  if (!data || typeof data !== "object" || !data.kind) return null;
  return {
    id: `upload:${row.id}`,
    title: row.title || "Untitled list",
    subtitle: row.subtitle,
    description: row.description,
    author: row.author || "A collector",
    likes: 0,
    accent: row.accent || "violet",
    kind: data.kind,
    setId: data.setId,
    dex: data.dex,
    names: data.names,
    series: data.series,
    keys: data.keys,
    rule: data.rule,
    uploaded: true,
    ownerId: row.ownerId,
  };
}

/**
 * A saved shelf copy follows the shelf as it is now. When a shelf gains or
 * changes cards, the saved list shows the new cards and keeps its own progress,
 * layout and accent.
 */
export function refreshShelves(store: Store): Store {
  let changed = false;
  const lists = store.lists.map((list) => {
    if (!list.recipeId) return list;
    const pick = COMMUNITY.find((entry) => entry.id === list.recipeId);
    if (!pick) return list;
    const fresh = listFromCommunity(pick);
    const next: MasterList = {
      ...list,
      kind: fresh.kind,
      title: fresh.title,
      subtitle: fresh.subtitle,
      description: fresh.description,
      author: fresh.author,
      likes: fresh.likes,
      setId: fresh.setId,
      dex: fresh.dex,
      names: fresh.names,
      series: fresh.series,
      keys: fresh.keys,
      rule: fresh.rule,
      official: fresh.official,
    };
    if (JSON.stringify(next) !== JSON.stringify(list)) changed = true;
    return next;
  });
  return changed ? { ...store, lists } : store;
}
