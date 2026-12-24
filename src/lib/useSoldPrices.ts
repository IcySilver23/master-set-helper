import { useEffect, useState } from "react";
import { loadSoldPrices, type SoldPrices } from "./prices";

/** Recorded sold prices from other sites, loaded once for a view. */
export function useSoldPrices(): SoldPrices | null {
  const [soldPrices, setSoldPrices] = useState<SoldPrices | null>(null);
  useEffect(() => {
    let alive = true;
    void loadSoldPrices().then((next) => {
      if (alive) setSoldPrices(next);
    });
    return () => {
      alive = false;
    };
  }, []);
  return soldPrices;
}
