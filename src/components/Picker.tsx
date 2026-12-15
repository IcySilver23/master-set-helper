import { useEffect, useMemo, useState } from "react";
import type { Catalog, Card } from "../lib/types";
import { cardArtUrl } from "../lib/catalog";
import { cx, num } from "../lib/format";
import { cardPrice, loadSetPrices, loadSetLinks, money, productUrl, type SetPrices } from "../lib/prices";
import { Icon, Modal, SearchField } from "./ui";

function PickerThumb({ card }: { card: Card }) {
  const src = cardArtUrl(card);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) return <span className="picker-blank">{card.number}</span>;
  return <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

export function CardPicker({
  catalog,
  selected,
  onToggle,
  onClose,
}: {
  catalog: Catalog;
  selected: string[];
  onToggle: (key: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [linksBySet, setLinksBySet] = useState<Record<string, Record<string, number>>>({});
  const [prices, setPrices] = useState<SetPrices | null>(null);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const out: Card[] = [];
    for (const card of catalog.cards) {
      if (out.length >= 60) break;
      if (`${card.name} ${card.number}`.toLowerCase().includes(q)) out.push(card);
    }
    return out;
  }, [catalog, query]);

  // Each set lends the product number of its cards, a few files at a time.
  useEffect(() => {
    const ids: string[] = [];
    for (const card of results) {
      if (!ids.includes(card.setId)) ids.push(card.setId);
    }
    const todo = ids.filter((id) => !(id in linksBySet)).slice(0, 24);
    if (!todo.length) return;
    let alive = true;
    void (async () => {
      const found: Record<string, Record<string, number>> = {};
      for (let i = 0; i < todo.length; i += 6) {
        const batch = todo.slice(i, i + 6);
        const rows = await Promise.all(batch.map((id) => loadSetLinks(id)));
        batch.forEach((id, index) => {
          found[id] = rows[index] ?? {};
        });
      }
      if (alive) setLinksBySet((prev) => ({ ...prev, ...found }));
    })();
    return () => {
      alive = false;
    };
  }, [results, linksBySet]);

  // The price of each result: read the price files of the sets on screen.
  useEffect(() => {
    let alive = true;
    const ids: string[] = [];
    for (const card of results) {
      if (!ids.includes(card.setId)) ids.push(card.setId);
    }
    if (!ids.length) {
      setPrices(null);
      return;
    }
    void (async () => {
      const rows = await Promise.all(ids.map((id) => loadSetPrices(id)));
      if (!alive) return;
      const merged: SetPrices = { updated: "", prices: {} };
      for (const row of rows) {
        if (!row) continue;
        if (row.updated > merged.updated) merged.updated = row.updated;
        Object.assign(merged.prices, row.prices);
      }
      setPrices(Object.keys(merged.prices).length ? merged : null);
    })();
    return () => {
      alive = false;
    };
  }, [results]);

  return (
    <Modal open onClose={onClose} title="Add cards" subtitle="Search by card name or number. Click a card to add or remove it." wide>
      <div className="picker">
        <SearchField value={query} onChange={setQuery} placeholder="Pikachu, Charizard, 199…" />
        <div className="picker-count">{num(selected.length)} cards picked</div>
        <div className="picker-list">
          {results.map((card) => {
            const set = catalog.sets.find((entry) => entry.id === card.setId);
            const active = selected.includes(card.key);
            const url = productUrl(linksBySet[card.setId]?.[card.key]);
            const price = prices ? cardPrice(prices, card.key) : null;
            return (
              <div className="picker-item" key={card.key}>
                <button
                  type="button"
                  className={cx("picker-row", active && "active")}
                  onClick={() => onToggle(card.key)}
                >
                  <PickerThumb card={card} />
                  <span className="picker-name">
                    <strong>{card.name}</strong>
                    <em>
                      {set?.name ?? card.setId} · #{card.number}
                      {price ? ` · ${money(price)}` : ""}
                    </em>
                  </span>
                  <span className={cx("picker-check", active && "on")}>
                    {active ? <Icon name="check" size={14} /> : <Icon name="plus" size={14} />}
                  </span>
                </button>
                {url ? (
                  <a
                    className="picker-buy"
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    title={`Buy ${card.name} on TCGplayer`}
                  >
                    <Icon name="cart" size={15} />
                  </a>
                ) : null}
              </div>
            );
          })}
          {!results.length ? (
            <p className="picker-hint">
              {query.trim().length < 2 ? "Type at least two letters." : "No cards match that search."}
            </p>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
