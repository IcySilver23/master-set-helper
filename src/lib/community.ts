import type { MasterList } from "./types";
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
}

const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, i) => start + i);

export const COMMUNITY: CommunitySet[] = [
  {
    id: "community-kanto-151",
    title: "Kanto 151",
    subtitle: "Every Kanto Pokémon in the Scarlet & Violet era",
    description:
      "All 151 Kanto species from Scarlet & Violet sets, printing by printing. The 151 set and Paldean Fates do the heavy lifting, but every modern Kanto card counts.",
    author: "Professor Binder",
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
    author: "UmbreonOnly",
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
    author: "Volt Tackle",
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
    author: "DragonVault",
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
    author: "Era Keeper",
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
    author: "Era Keeper",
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
    author: "Binder League",
    likes: 142,
    accent: "moss",
    kind: "trainer",
    names: ["Brock", "Misty", "Lt. Surge", "Erika", "Koga", "Sabrina", "Blaine", "Giovanni"],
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
    recipeId: set.id,
    exclude: [],
    config: defaultConfig(set.accent),
    createdAt: Date.now(),
  };
}
