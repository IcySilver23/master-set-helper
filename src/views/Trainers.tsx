import { useMemo, useState } from "react";
import { ListCard } from "../components/ListCard";
import { Chip, Icon, SearchField } from "../components/ui";
import { computeStats, listCards, trainerCardCounts } from "../lib/catalog";
import { TRAINER_CAMEOS } from "../lib/cameos";
import { TRAINER_PEOPLE } from "../lib/people";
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

  // Only named characters, not items or generic Trainer classes.
  const people = useMemo(() => {
    const wanted = new Set(TRAINER_PEOPLE);
    return catalog.trainers
      .filter((entry) => wanted.has(entry.name))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [catalog.trainers]);

  // Count every card in the character's master set, not only the cards named
  // exactly after the character.
  const counts = useMemo(
    () => trainerCardCounts(catalog, people.map((entry) => entry.name)),
    [catalog, people],
  );

  const trainers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? people.filter((entry) => entry.name.toLowerCase().includes(q)) : people;
  }, [people, query]);

  const trackedCards = useMemo(
    () => tracked.map((list) => ({ list, stats: computeStats(listCards(catalog, list, store), store) })),
    [catalog, store, tracked],
  );

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Trainer master sets</span>
        <h1>Every character, every card</h1>
        <p>
          The Trainers who are named characters. Each one holds the Trainer cards, the cards named after the character
          and the cards where the character stands in the art. Follow Iono, Cynthia, N, or any character you like.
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
        <SearchField value={query} onChange={setQuery} placeholder="Search characters" />
        <div className="controls">
          <span className="result-count">{num(people.length)} characters</span>
        </div>
      </div>

      <div className="trainer-grid">
        {trainers.map((entry) => {
          const count = counts.get(entry.name) ?? 0;
          const artCount = TRAINER_CAMEOS[entry.name]?.length ?? 0;
          return (
            <a className="trainer-tile panel" key={entry.name} href={href.trainer(entry.name)}>
              <span className="trainer-icon">
                <Icon name="users" size={16} />
              </span>
              <span className="trainer-name">{entry.name}</span>
              <span className="trainer-count">
                {num(count)} {count === 1 ? "card" : "cards"}
              </span>
              {artCount ? <Chip tone="accent">{artCount} in art</Chip> : null}
              {trackedNames.has(entry.name) ? (
                <Chip tone="good">Following</Chip>
              ) : (
                <Icon name="right" size={14} />
              )}
            </a>
          );
        })}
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
