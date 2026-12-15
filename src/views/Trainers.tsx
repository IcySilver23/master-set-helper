import { useMemo, useState } from "react";
import { ListCard } from "../components/ListCard";
import { Chip, Icon, SearchField } from "../components/ui";
import { computeStats, listCards } from "../lib/catalog";
import { TRAINER_CAMEOS } from "../lib/cameos";
import { num } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";

export function Trainers({ catalog, store }: ViewProps) {
  const [query, setQuery] = useState("");

  const tracked = useMemo(() => store.lists.filter((list) => list.kind === "trainer"), [store.lists]);
  const trackedNames = useMemo(() => {
    const set = new Set<string>();
    tracked.forEach((list) => list.names?.forEach((name) => set.add(name)));
    return set;
  }, [tracked]);

  const trainers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? catalog.trainers.filter((entry) => entry.name.toLowerCase().includes(q)) : catalog.trainers;
    return list.slice(0, 60);
  }, [catalog.trainers, query]);

  const trackedCards = useMemo(
    () => tracked.map((list) => ({ list, stats: computeStats(listCards(catalog, list, store), store) })),
    [catalog, store, tracked],
  );

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Trainer master sets</span>
        <h1>Every Trainer, every art</h1>
        <p>
          Supporters, Items and Stadiums across every set. Follow Boss's Orders, Professor's Research, or any Trainer
          name you like.
        </p>
      </header>

      {trackedCards.length ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Following</h2>
              <p>Your Trainer master sets.</p>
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
        <SearchField value={query} onChange={setQuery} placeholder="Search Trainer card names" />
        <div className="controls">
          <span className="result-count">{num(catalog.trainers.length)} Trainer names</span>
        </div>
      </div>

      <div className="trainer-grid">
        {trainers.map((entry) => (
          <a className="trainer-tile panel" key={entry.name} href={href.trainer(entry.name)}>
            <span className="trainer-icon">
              <Icon name="users" size={16} />
            </span>
            <span className="trainer-name">{entry.name}</span>
            <span className="trainer-count">{num(entry.count)} cards</span>
            {TRAINER_CAMEOS[entry.name] ? <Chip tone="accent">{TRAINER_CAMEOS[entry.name].length} in art</Chip> : null}
            {trackedNames.has(entry.name) ? (
              <Chip tone="good">Following</Chip>
            ) : (
              <Icon name="right" size={14} />
            )}
          </a>
        ))}
      </div>

      {!trainers.length ? (
        <div className="empty panel">
          <h3>No Trainers match</h3>
          <p>Try another name.</p>
        </div>
      ) : null}
    </div>
  );
}
