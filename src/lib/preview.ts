import { defaultConfig } from "./collection";
import { accentColors, trainerPeople } from "./catalog";
import type { Catalog, MasterList, Store } from "./types";

export function previewForSet(catalog: Catalog, setId: string): MasterList | null {
  const set = catalog.sets.find((entry) => entry.id === setId);
  if (!set) return null;
  return {
    id: `preview:${setId}`,
    kind: "set",
    setId,
    title: set.name,
    subtitle: `${set.series} · ${set.printed} cards + ${set.total - set.printed} secret rares`,
    exclude: [],
    config: defaultConfig("set", "violet"),
    createdAt: 0,
  };
}

export function previewForSpecies(catalog: Catalog, dex: number): MasterList | null {
  const species = catalog.species.find((entry) => entry.dex === dex);
  if (!species) return null;
  return {
    id: `preview:dex-${dex}`,
    kind: "species",
    dex: [dex],
    title: species.name,
    subtitle: `National Dex #${String(dex).padStart(3, "0")} · every card of this species`,
    exclude: [],
    config: defaultConfig("species", "ember"),
    createdAt: 0,
  };
}

export function previewForIllustrator(catalog: Catalog, name: string): MasterList | null {
  const artist = catalog.artists.find((entry) => entry.name === name);
  if (!artist) return null;
  return {
    id: `preview:illustrator-${name}`,
    kind: "illustrator",
    artists: [name],
    title: name,
    subtitle: `Illustrator · ${artist.count} ${artist.count === 1 ? "card" : "cards"}`,
    exclude: [],
    config: defaultConfig("illustrator", "tide"),
    createdAt: 0,
  };
}

export function previewForTrainer(catalog: Catalog, name: string): MasterList | null {
  if (!trainerPeople(catalog).includes(name)) return null;
  return {
    id: `preview:trainer-${name}`,
    kind: "trainer",
    names: [name],
    title: name,
    subtitle: "Trainer cards, named cards and optional art cameos",
    exclude: [],
    config: defaultConfig("trainer", "moss"),
    createdAt: 0,
  };
}

export function trackedSet(store: Store, setId: string): MasterList | undefined {
  return store.lists.find((list) => list.kind === "set" && list.setId === setId);
}

export function trackedSpecies(store: Store, dex: number): MasterList | undefined {
  return store.lists.find((list) => list.kind === "species" && list.dex?.length === 1 && list.dex[0] === dex);
}

export function trackedTrainer(store: Store, name: string): MasterList | undefined {
  return store.lists.find((list) => list.kind === "trainer" && list.names?.length === 1 && list.names[0] === name);
}

export function trackedIllustrator(store: Store, name: string): MasterList | undefined {
  return store.lists.find((list) => list.kind === "illustrator" && list.artists?.length === 1 && list.artists[0] === name);
}

export function accentPreview(accent: string) {
  return accentColors(accent);
}
