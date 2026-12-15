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
  {
    id: "community-rainbow-rares",
    title: "Rainbow Rares",
    subtitle: "Every rainbow rare from Sun & Moon to today",
    description:
      "The rainbow secret rare of every set that has one. One shelf for the cards most collectors chase last.",
    author: "Prism Binder",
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
    author: "Shiny Shelf",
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
    author: "Radiant Row",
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
    author: "Gallery Keeper",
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
    author: "Shiny Shelf",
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
    author: "Art Binder",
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
    author: "Deck Lab",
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
    author: "Era Keeper",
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
    author: "Box Opener",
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
    author: "Starter Set",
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
    author: "Gold Binder",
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
    author: "Art Binder",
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
    author: "Prism Binder",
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
    author: "Shiny Shelf",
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
    author: "Colour Keeper",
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
    author: "Era Keeper",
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
    author: "Era Keeper",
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
    author: "Star Chaser",
    likes: 304,
    accent: "ember",
    kind: "recipe",
    rule: { rarity: "^Rare Holo Star$" },
  },
  {
    id: "community-n",
    title: "N, Every Card",
    subtitle: "The Team Plasma leader, card by card",
    description:
      "Every card of N or with N in its name: his Supporter cards, N's Resolve, N's Plan, N's Castle and N's PP Up, plus his Pokémon such as N's Zoroark, N's Reshiram and N's Zekrom. It also holds the cards where N stands in the art: Reshiram & Zekrom-GX and the Brilliant Stars Zekrom.",
    author: "Plasma Binder",
    likes: 187,
    accent: "mono",
    kind: "recipe",
    rule: {
      name: "^N(?![a-z])",
      cameos: ["sm12-157", "sm12-222", "sm12-259", "swsh9tg-TG05"],
    },
  },
  {
    id: "community-lillie",
    title: "Lillie, Every Card",
    subtitle: "The Alola friend of Nebby, card by card",
    description:
      "Every card of Lillie or with Lillie in its name: her Supporter cards, Lillie's Full Force, Lillie's Poké Doll, and her Pokémon such as Lillie's Clefairy ex and Lillie's Ribombee. It also holds the cards where Lillie stands in the art: Solgaleo & Lunala-GX, and Cosmog, Cosmoem, Lunala and Solgaleo from Celebrations.",
    author: "Alola Binder",
    likes: 214,
    accent: "bloom",
    kind: "recipe",
    rule: {
      name: "^Lillie(?![a-z])",
      cameos: [
        "sm12-75",
        "sm12-216",
        "sm12-254",
        "cel25-13",
        "cel25-14",
        "cel25-15",
        "cel25-21",
      ],
    },
  },
  {
    id: "community-cynthia",
    title: "Cynthia, Every Card",
    subtitle: "The Sinnoh Champion, card by card",
    description:
      "Every card of Cynthia or with Cynthia in its name: her Supporter cards, Cynthia's Feelings, Cynthia's Ambition, Cynthia & Caitlin, and her Pokémon such as Cynthia's Garchomp. It also holds the cards where Cynthia stands in the art: Garchomp from Ultra Prism and Forbidden Light, Garchomp V from the Astral Radiance Trainer Gallery, and Friends in Sinnoh.",
    author: "Sinnoh Binder",
    likes: 298,
    accent: "mono",
    kind: "recipe",
    rule: {
      name: "^Cynthia(?![a-z])",
      cameos: ["sm5-99", "sm6-62", "swsh10tg-TG23", "swsh12pt5-131", "swsh12pt5-149"],
    },
  },
  {
    id: "community-marnie",
    title: "Marnie, Every Card",
    subtitle: "The Spikemuth trainer, card by card",
    description:
      "Every card of Marnie or with Marnie in its name: her Supporter cards, Marnie's Pride, and her Pokémon such as Marnie's Purrloin and Marnie's Scrafty. It also holds the cards where Marnie stands in the art: Friends in Galar and the four Morpeko V-UNION promos.",
    author: "Galar Binder",
    likes: 176,
    accent: "violet",
    kind: "recipe",
    rule: {
      name: "^Marnie(?![a-z])",
      cameos: [
        "swsh9-140",
        "swsh12tg-TG23",
        "swshp-SWSH287",
        "swshp-SWSH288",
        "swshp-SWSH289",
        "swshp-SWSH290",
      ],
    },
  },
  {
    id: "community-hop",
    title: "Hop, Every Card",
    subtitle: "The Galar rival, card by card",
    description:
      "Every card of Hop or with Hop in its name: his Supporter cards and his Pokémon, such as Hop's Corviknight, Hop's Snorlax and Hop's Zacian ex. It also holds the cards where Hop stands in the art: Friends in Galar, and Zacian V and Zamazenta V from the Astral Radiance Trainer Gallery.",
    author: "Galar Binder",
    likes: 163,
    accent: "tide",
    kind: "recipe",
    rule: {
      name: "^Hop(?![a-z])",
      cameos: ["swsh9-140", "swsh12tg-TG23", "swsh10tg-TG21", "swsh10tg-TG22"],
    },
  },
  {
    id: "community-iono",
    title: "Iono, Every Card",
    subtitle: "The Levincia streamer, card by card",
    description:
      "Every card of Iono or with Iono in its name: her Supporter cards and her Pokémon, such as Iono's Voltorb, Iono's Wattrel and Iono's Bellibolt ex.",
    author: "Paldea Binder",
    likes: 241,
    accent: "ember",
    kind: "recipe",
    rule: { name: "^Iono(?![a-z])" },
  },
  {
    id: "community-steven",
    title: "Steven, Every Card",
    subtitle: "The Hoenn Champion, card by card",
    description:
      "Every card of Steven or with Steven in its name: his Supporter cards, Steven's Advice, Steven's Resolve, and his Pokémon such as Steven's Metagross. It also holds the card where Steven stands in the art: Metagross from Celestial Storm.",
    author: "Hoenn Binder",
    likes: 152,
    accent: "tide",
    kind: "recipe",
    rule: { name: "^Steven(?![a-z])", cameos: ["sm7-95"] },
  },
  {
    id: "community-acerola",
    title: "Acerola, Every Card",
    subtitle: "The Alola Ghost trial captain, card by card",
    description:
      "Every card of Acerola or with Acerola in its name: her Supporter cards, Acerola's Premonition and Acerola's Mischief. It also holds the cards where Acerola stands in the art: the Mimikyu Secret from Cosmic Eclipse, and the Mimikyu V and Mimikyu VMAX from the Brilliant Stars Trainer Gallery.",
    author: "Alola Binder",
    likes: 138,
    accent: "violet",
    kind: "recipe",
    rule: {
      name: "^Acerola(?![a-z])",
      cameos: ["sm12-245", "swsh9tg-TG16", "swsh9tg-TG17"],
    },
  },
  {
    id: "community-cheren",
    title: "Cheren, Every Card",
    subtitle: "The Unova teacher, card by card",
    description:
      "Every card of Cheren or with Cheren in its name: his Supporter cards and Cheren's Care. It also holds the cards where Cheren stands in the art: the Stoutland Secret from Cosmic Eclipse and the Castform from the Lost Origin Trainer Gallery.",
    author: "Unova Binder",
    likes: 121,
    accent: "moss",
    kind: "recipe",
    rule: { name: "^Cheren(?![a-z])", cameos: ["sm12-248", "swsh11tg-TG11"] },
  },
  {
    id: "community-arven",
    title: "Arven, Every Card",
    subtitle: "The Paldea cook, card by card",
    description:
      "Every card of Arven or with Arven in his name: his Supporter cards, Arven's Sandwich, and his Pokémon such as Arven's Mabosstiff ex. It also holds the cards where Arven stands in the art: the Mabosstiff Illustration Rare, and Friends in Paldea.",
    author: "Paldea Binder",
    likes: 204,
    accent: "ember",
    kind: "recipe",
    rule: {
      name: "^Arven(?![a-z])",
      cameos: ["sv1-218", "sv8pt5-109", "sv8pt5-137"],
    },
  },
  {
    id: "community-bianca",
    title: "Bianca, Every Card",
    subtitle: "The Unova friend, card by card",
    description:
      "Every card of Bianca or with Bianca in its name: her Supporter cards and Bianca's Devotion. It also holds the card where Bianca stands in the art: the Secret print of Random Receiver from Plasma Storm.",
    author: "Unova Binder",
    likes: 108,
    accent: "moss",
    kind: "recipe",
    rule: { name: "^Bianca(?![a-z])", cameos: ["bw8-138"] },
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
    rule: set.rule,
    recipeId: set.id,
    exclude: [],
    config: defaultConfig(set.accent),
    createdAt: Date.now(),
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
      rule: fresh.rule,
    };
    if (JSON.stringify(next) !== JSON.stringify(list)) changed = true;
    return next;
  });
  return changed ? { ...store, lists } : store;
}
