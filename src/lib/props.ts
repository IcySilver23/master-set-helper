import type { AccountState, ShelvesState } from "./account";
import type { CardActions } from "./actions";
import type { Catalog, ListKind, Store } from "./types";

export interface ViewProps {
  catalog: Catalog;
  store: Store;
  actions: CardActions;
  updateStore: (fn: (store: Store) => Store) => void;
  account: AccountState;
  shelves: ShelvesState;
  openAccount: () => void;
}

export const KIND_LABEL: Record<ListKind, string> = {
  set: "Official set",
  species: "Pokémon master set",
  trainer: "Trainer master set",
  illustrator: "Illustrator master set",
  era: "Era master set",
  recipe: "Subset list",
  custom: "Custom list",
};

export function kindLabel(kind: ListKind): string {
  return KIND_LABEL[kind] ?? "Master set";
}
