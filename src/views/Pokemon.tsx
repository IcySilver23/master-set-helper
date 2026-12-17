import { useMemo, useState } from "react";
import { ListCard } from "../components/ListCard";
import { Chip, Icon, SearchField } from "../components/ui";
import { computeStats, listCards, speciesCardCounts } from "../lib/catalog";
import { num } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";

export function Pokemon({ catalog, store }: ViewProps) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"cards" | "dex">("cards");

  const tracked = useMemo(
    () => store.lists.filter((list) => list.kind === "species"),
    [store.lists],
  );

  const trackedDex = useMemo(() => {
    const set = new Set<number>();
    tracked.forEach((list) => list.dex?.forEach((dex) => set.add(dex)));
    return set;
  }, [tracked]);

  const counts = useMemo(() => speciesCardCounts(catalog), [catalog]);

  const species = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalog.species.filter((entry) => {
      if (!q) return true;
      return entry.name.toLowerCase().includes(q) || String(entry.dex) === q || `#${entry.dex}` === q;
    });
    const total = (entry: { dex: number; count: number }) => counts.get(entry.dex)?.total ?? entry.count;
    const sorted = [...list].sort((a, b) =>
      sort === "cards" ? total(b) - total(a) || a.dex - b.dex : a.dex - b.dex,
    );
    return sorted.slice(0, q ? 120 : 48);
  }, [catalog.species, counts, query, sort]);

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
        <span className="eyebrow">Pokémon master sets</span>
        <h1>One Pokémon, every printing</h1>
        <p>
          Pick a species and the tracker pulls every card of it from all {num(catalog.sets.length)} sets. Cameo cards
          show where the Pokémon appears in another card's art. Turn cameo cards on or off in the list settings.
          Regional forms and Mega evolutions count as the same National Dex number.
        </p>
      </header>

      {trackedCards.length ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Following</h2>
              <p>Your Pokémon master sets.</p>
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
        <SearchField value={query} onChange={setQuery} placeholder="Search by name or National Dex number" />
        <div className="controls">
          <div className="seg">
            <button type="button" className={`seg-item${sort === "cards" ? " active" : ""}`} onClick={() => setSort("cards")}>
              Most cards
            </button>
            <button type="button" className={`seg-item${sort === "dex" ? " active" : ""}`} onClick={() => setSort("dex")}>
              Dex order
            </button>
          </div>
        </div>
      </div>

      <div className="species-grid">
        {species.map((entry) => {
          const info = counts.get(entry.dex);
          const artCount = info?.cameos ?? 0;
          const count = info?.total ?? entry.count;
          const followed = trackedDex.has(entry.dex);
          return (
            <a className={`species-tile panel${followed ? " followed" : ""}`} key={entry.dex} href={href.species(entry.dex)}>
              <span className="dex-badge">#{String(entry.dex).padStart(3, "0")}</span>
              <span className="species-name">{entry.name}</span>
              <span className="species-meta">
                <span className="species-count">
                  {num(count)} {count === 1 ? "card" : "cards"}
                </span>
                {artCount ? <Chip tone="accent" className="species-art">{num(artCount)} in art</Chip> : null}
              </span>
              {followed ? (
                <Chip tone="good" className="species-chip">
                  Following
                </Chip>
              ) : (
                <span className="species-go">
                  <Icon name="right" size={14} />
                </span>
              )}
            </a>
          );
        })}
      </div>

      {!species.length ? (
        <div className="empty panel">
          <h3>No Pokémon match</h3>
          <p>Try a shorter name, or the National Dex number.</p>
        </div>
      ) : null}

      <p className="page-note">
        {query ? `Showing ${species.length} matches` : `Showing the 48 species with the most cards. Search to find any of ${num(catalog.species.length)}.`}
      </p>
    </div>
  );
}
