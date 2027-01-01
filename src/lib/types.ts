export type Supertype = "P" | "T" | "E";

export interface SetInfo {
  index: number;
  id: string;
  name: string;
  series: string;
  printed: number;
  total: number;
  released: string;
  code: string;
  logo?: boolean;
}

export interface Card {
  key: string;
  setIndex: number;
  setId: string;
  number: string;
  name: string;
  supertype: Supertype;
  subtypes: string[];
  rarity: string;
  types: string[];
  dex: number[];
  sort: number;
  img?: string;
  /** Illustrator credit printed on the card, cleaned of extra spacing. */
  artist?: string;
  /** Individual illustrators named in the credit, used for illustrator lists. */
  artists: string[];
  /** True when the card has a reverse holo printing. Missing when the data file is not loaded. */
  reverse?: boolean;
  /** Every printing kind TCGplayer lists for this card. Missing when the card has no data. */
  printings?: string[];
}

export interface SpeciesEntry {
  dex: number;
  name: string;
  count: number;
}

export interface TrainerEntry {
  name: string;
  count: number;
}

export interface ArtistEntry {
  name: string;
  count: number;
}

export interface Catalog {
  generated: string;
  sets: SetInfo[];
  cards: Card[];
  byKey: Map<string, Card>;
  bySet: Map<string, Card[]>;
  setById: Map<string, SetInfo>;
  series: string[];
  species: SpeciesEntry[];
  trainers: TrainerEntry[];
  artists: ArtistEntry[];
  /** Secondary Pokémon cards (cameos) by National Dex number. */
  cameos: Map<number, string[]>;
}

export type ListKind = "set" | "species" | "trainer" | "illustrator" | "era" | "recipe" | "custom";

/** A pattern that picks cards for a subset list, such as every rainbow rare. */
export interface ListRule {
  /** Card keys to take, for a list of hand-checked cards. */
  cards?: string[];
  /** Set ids to read. Every set when empty. */
  sets?: string[];
  /** Card number pattern, for example "^RC" for the Radiant Collection. */
  number?: string;
  /** Rarity pattern, for example "^Rare Rainbow$". */
  rarity?: string;
  /** Card name pattern. */
  name?: string;
  /** Earliest set release date to read, as YYYY-MM-DD. */
  since?: string;
  /** Card keys whose art shows the subject, when the name does not. */
  cameos?: string[];
}
export type Layout = "grid" | "list";
export type SortMode = "manual" | "number" | "name" | "rarity" | "progress";

export interface ListConfig {
  variants: Record<string, boolean>;
  layout: Layout;
  sort: SortMode;
  accent: string;
  /** Add the set promos (set lists only). */
  promos: boolean;
  /** Add the set's Classic Collection cards (set lists only). */
  classic: boolean;
  /** Put every printing on its own row instead of one row per card. */
  split: boolean;
  /** Add secondary cameo cards. On by default for species and trainer lists. */
  cameo: boolean;
}

export interface MasterList {
  id: string;
  kind: ListKind;
  title: string;
  subtitle?: string;
  description?: string;
  author?: string;
  likes?: number;
  setId?: string;
  dex?: number[];
  names?: string[];
  artists?: string[];
  series?: string[];
  keys?: string[];
  rule?: ListRule;
  recipeId?: string;
  /** True for a built-in list made by the site, not by a user. */
  official?: boolean;
  exclude: string[];
  config: ListConfig;
  createdAt: number;
}

export interface Settings {
  accent: string;
  cardSize: "s" | "m" | "l";
  hideImages: boolean;
  compact: boolean;
}

export interface Store {
  version: number;
  settings: Settings;
  collection: Record<string, Record<string, number>>;
  wants: Record<string, string[]>;
  notes: Record<string, string>;
  overrides: Record<string, { add: string[]; remove: string[] }>;
  lists: MasterList[];
}

export interface ListStats {
  cards: number;
  ownedCards: number;
  slots: number;
  ownedSlots: number;
  wanted: number;
  secrets: number;
  ownedSecrets: number;
  variants: { kind: string; total: number; owned: number }[];
}

export interface ResolvedCard {
  card: Card;
  set: SetInfo;
  variants: string[];
  isSecret: boolean;
  /** Unique key for this row (a card can appear once per printing). */
  renderKey: string;
  split: boolean;
  /** True when a species or trainer list shows this card only as a secondary cameo. */
  cameo?: boolean;
}
