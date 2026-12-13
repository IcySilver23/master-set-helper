export interface CardActions {
  toggleOwned(key: string, variant: string): void;
  setQty(key: string, variant: string, qty: number): void;
  toggleWant(key: string, variant: string): void;
  setNote(key: string, note: string): void;
  addPrinting(key: string, variant: string): void;
  hidePrinting(key: string, variant: string): void;
  resetPrintings(key: string): void;
}
