import CARD_CAMEOS from "./card-cameos.json";
import { TRAINER_PEOPLE } from "./people";

/**
 * Cards where a character stands in the art, while the card's own name is
 * something else. Each key is a character name in TRAINER_PEOPLE. Each value
 * lists the card keys of the art cards.
 *
 * CHECKED_CAMEOS holds cards checked in the art itself, or named on a
 * Bulbapedia card page as "featured in the illustration". Card Cameos adds
 * the rest of its English Trainer cameo lists (see scripts/build-cameo-data.mjs).
 */
const CHECKED_CAMEOS: Record<string, string[]> = {
  N: ["sm12-157", "sm12-222", "sm12-259", "swsh9tg-TG05"],
  Lillie: ["sm12-75", "sm12-216", "sm12-254", "cel25-13", "cel25-14", "cel25-15", "cel25-21"],
  Cynthia: ["sm5-99", "sm6-62", "swsh10tg-TG23", "swsh12pt5-131", "swsh12pt5-149"],
  Marnie: ["swsh9-140", "swsh12tg-TG23", "swshp-SWSH287", "swshp-SWSH288", "swshp-SWSH289", "swshp-SWSH290"],
  May: ["swsh12tg-TG14", "swsh12tg-TG15"],
  Hop: ["swsh9-140", "swsh12tg-TG23", "swsh10tg-TG21", "swsh10tg-TG22"],
  Steven: ["sm7-95"],
  Acerola: ["sm12-245", "swsh9tg-TG16", "swsh9tg-TG17"],
  Cheren: ["sm12-248", "swsh11tg-TG11"],
  Arven: ["sv1-218", "sv8pt5-109", "sv8pt5-137"],
  Bianca: ["bw8-138"],
  Bea: ["swsh10tg-TG07"],
  Bede: ["swsh12tg-TG17"],
  Candice: ["swsh12-43"],
  Diantha: ["swsh12tg-TG05"],
  Elesa: ["swsh12tg-TG03"],
  Gardenia: ["swsh11tg-TG02"],
  Grimsley: ["swsh9tg-TG10"],
  Janine: ["swsh9tg-TG09"],
  Jasmine: ["swsh10tg-TG11"],
  Kabu: ["swsh11tg-TG14", "swsh11tg-TG15"],
  Karen: ["swsh9tg-TG22", "swsh9tg-TG23"],
  Leon: ["swsh4-25", "swsh11tg-TG03"],
  Lisia: ["swsh12tg-TG11"],
  Melony: ["swsh10tg-TG04"],
  Misty: ["swsh10tg-TG13", "gym2-121"],
  Morty: ["swsh9tg-TG06"],
  Peony: ["swsh10tg-TG14", "swsh10tg-TG29"],
  Phoebe: ["swsh11tg-TG07"],
  Piers: ["swsh10tg-TG10"],
  "Professor Kukui": ["swsh12tg-TG07"],
  Raihan: ["swsh12tg-TG30"],
  Rosa: ["swsh12tg-TG13"],
  Rose: ["swsh11tg-TG21", "swsh11tg-TG22"],
  Serena: ["swsh12tg-TG01"],
  Sidney: ["swsh10tg-TG09"],
  Sonia: ["swsh9tg-TG13", "swsh10tg-TG19"],
  Wallace: ["swsh12tg-TG02"],
  Zinnia: ["swsh12tg-TG29"],
};

function mergeCameos(): Record<string, string[]> {
  const people = new Set(TRAINER_PEOPLE);
  const merged: Record<string, string[]> = {};
  const sources: Record<string, string[]>[] = [CHECKED_CAMEOS, CARD_CAMEOS as Record<string, string[]>];
  for (const source of sources) {
    for (const [name, keys] of Object.entries(source)) {
      if (!people.has(name)) continue;
      const set = new Set(merged[name] ?? []);
      for (const key of keys) set.add(key);
      merged[name] = [...set];
    }
  }
  return merged;
}

export const TRAINER_CAMEOS: Record<string, string[]> = mergeCameos();
