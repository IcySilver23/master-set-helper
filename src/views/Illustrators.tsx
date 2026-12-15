import { useMemo, useState } from "react";
import { ListCard } from "../components/ListCard";
import { Chip, Icon, SearchField } from "../components/ui";
import { computeStats, listCards } from "../lib/catalog";
import { num } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";

export function Illustrators({ catalog, store }: ViewProps) {
  const [query, setQuery] = useState("");

  const tracked = useMemo(
    () => store.lists.filter((list) => list.kind === "illustrator"),
    [store.lists],
  );

  const trackedNames = useMemo(() => {
    const set = new Set<string>();
    tracked.forEach((list) => list.artists?.forEach((name) => set.add(name)));
    return set;
  }, [tracked]);

  const artists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? catalog.artists.filter((entry) => entry.name.toLowerCase().includes(q)) : catalog.artists;
  }, [catalog.artists, query]);

  const trackedCards = useMemo(
    () =>
      tracked.map((list) => ({
        list,
        stats: computeStats(listCards(catalog, list, store), store),
      })),
    [catalog, store, tracked],
  );

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Illustrator master sets</span>
        <h1>Every artist, every card</h1>
        <p>
          The illustrators credited on the cards. Open an illustrator to see every card they drew, and follow the
          artists you like.
        </p>
      </header>

      {trackedCards.length ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Following</h2>
              <p>Your illustrator master sets.</p>
            </div>
          </div>
          <div className="list-grid">
            {trackedCards.map((item) => (
              <ListCard key={item.list.id} list={item.list} stats={item.stats} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search illustrators" />
        <div className="controls">
          <span className="result-count">{num(catalog.artists.length)} illustrators</span>
        </div>
      </div>

      <div className="trainer-grid">
        {artists.map((entry) => (
          <a className="trainer-tile panel" key={entry.name} href={href.illustrator(entry.name)}>
            <span className="trainer-icon">
              <Icon name="brush" size={16} />
            </span>
            <span className="trainer-name">{entry.name}</span>
            <span className="trainer-meta">
              <span className="trainer-count">
                {num(entry.count)} {entry.count === 1 ? "card" : "cards"}
              </span>
            </span>
            {trackedNames.has(entry.name) ? (
              <Chip tone="good">Following</Chip>
            ) : (
              <Icon name="right" size={14} />
            )}
          </a>
        ))}
      </div>

      {!artists.length ? (
        <div className="empty panel">
          <h3>No illustrators match</h3>
          <p>Try another name.</p>
        </div>
      ) : null}
    </div>
  );
}
