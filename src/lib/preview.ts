import { defaultConfig } from "./collection";
import { accentColors } from "./catalog";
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
    config: defaultConfig("violet"),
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
    config: defaultConfig("ember"),
    createdAt: 0,
  };
}

export function previewForTrainer(catalog: Catalog, name: string): MasterList | null {
  const trainer = catalog.trainers.find((entry) => entry.name === name);
  if (!trainer) return null;
  return {
    id: `preview:trainer-${name}`,
    kind: "trainer",
    names: [name],
    title: name,
    subtitle: "Every card for this character: Trainer cards, named cards and art cards",
    exclude: [],
    config: defaultConfig("moss"),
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

export function accentPreview(accent: string) {
  return accentColors(accent);
}
