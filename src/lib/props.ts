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

export const CUSTOM_SET_LABEL = "Custom set";
export const CREATE_CUSTOM_SET_LABEL = "Create custom set";
export const NEW_CUSTOM_SET_TITLE = "New custom set";

export const KIND_LABEL: Record<ListKind, string> = {
  set: "Official set",
  species: "Pokémon master set",
  trainer: "Trainer master set",
  illustrator: "Illustrator master set",
  era: "Era master set",
  recipe: "Subset list",
  custom: CUSTOM_SET_LABEL,
};

export function kindLabel(kind: ListKind): string {
  return KIND_LABEL[kind] ?? "Master set";
}
