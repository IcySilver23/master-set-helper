import { useEffect, useMemo, useState } from "react";
import type { Catalog, Card } from "../lib/types";
import { cardArtUrl } from "../lib/catalog";
import { cx, num } from "../lib/format";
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

  return (
    <Modal open onClose={onClose} title="Add cards" subtitle="Search by card name or number. Click a card to add or remove it." wide>
      <div className="picker">
        <SearchField value={query} onChange={setQuery} placeholder="Pikachu, Charizard, 199…" />
        <div className="picker-count">{num(selected.length)} cards picked</div>
        <div className="picker-list">
          {results.map((card) => {
            const set = catalog.sets.find((entry) => entry.id === card.setId);
            const active = selected.includes(card.key);
            return (
              <button
                key={card.key}
                type="button"
                className={cx("picker-row", active && "active")}
                onClick={() => onToggle(card.key)}
              >
                <PickerThumb card={card} />
                <span className="picker-name">
                  <strong>{card.name}</strong>
                  <em>
                    {set?.name ?? card.setId} · #{card.number}
                  </em>
                </span>
                <span className={cx("picker-check", active && "on")}>
                  {active ? <Icon name="check" size={14} /> : <Icon name="plus" size={14} />}
                </span>
              </button>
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
