import { useMemo, useState } from "react";
import { ListCard } from "../components/ListCard";
import { Segmented } from "../components/ui";
import { computeStats, listCards } from "../lib/catalog";
import { num, pct } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";

type Shelf = "all" | "doing" | "todo" | "done";

export function MySets({ catalog, store }: ViewProps) {
  const [shelf, setShelf] = useState<Shelf>("all");

  const mine = useMemo(
    () =>
      store.lists
        .map((list) => ({ list, stats: computeStats(listCards(catalog, list, store), store) }))
        .map((item) => {
          const value = pct(item.stats.ownedSlots, item.stats.slots);
          const state: Shelf =
            item.stats.slots > 0 && item.stats.ownedSlots >= item.stats.slots
              ? "done"
              : item.stats.ownedSlots > 0
                ? "doing"
                : "todo";
          return { ...item, value, state };
        })
        .sort((a, b) => b.value - a.value || a.list.title.localeCompare(b.list.title)),
    [catalog, store],
  );

  const totals = useMemo(
    () =>
      mine.reduce(
        (acc, item) => ({
          slots: acc.slots + item.stats.slots,
          ownedSlots: acc.ownedSlots + item.stats.ownedSlots,
          cards: acc.cards + item.stats.cards,
          done: acc.done + (item.state === "done" ? 1 : 0),
          doing: acc.doing + (item.state === "doing" ? 1 : 0),
          todo: acc.todo + (item.state === "todo" ? 1 : 0),
        }),
        { slots: 0, ownedSlots: 0, cards: 0, done: 0, doing: 0, todo: 0 },
      ),
    [mine],
  );

  const shown = shelf === "all" ? mine : mine.filter((item) => item.state === shelf);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">My sets</span>
          <h1>Your followed sets</h1>
          <p>
            Every set, Pokémon, Trainer and community list you follow, with its progress. Add more from the Sets,
            Pokémon, Trainers and Community tabs.
          </p>
        </div>
      </header>

      {mine.length ? (
        <>
          <section className="stats">
            <div className="stat panel">
              <span className="stat-label">Sets followed</span>
              <strong className="stat-value">{num(mine.length)}</strong>
              <span className="stat-sub">
                {num(totals.doing)} in progress · {num(totals.done)} finished
              </span>
            </div>
            <div className="stat panel">
              <span className="stat-label">Printings owned</span>
              <strong className="stat-value">
                {num(totals.ownedSlots)} <span className="muted">/ {num(totals.slots)}</span>
              </strong>
              <span className="stat-sub">{num(totals.cards)} cards in these lists</span>
            </div>
            <div className="stat panel">
              <span className="stat-label">Whole collection</span>
              <strong className="stat-value">{pct(totals.ownedSlots, totals.slots)}%</strong>
              <span className="stat-sub">of every printing you follow</span>
            </div>
            <div className="stat panel">
              <span className="stat-label">Next to find</span>
              <strong className="stat-value">{num(Math.max(totals.slots - totals.ownedSlots, 0))}</strong>
              <span className="stat-sub">printings still missing</span>
            </div>
          </section>

          <div className="toolbar">
            <span className="result-count">{num(shown.length)} lists</span>
            <div className="controls">
              <Segmented
                value={shelf}
                onChange={setShelf}
                options={[
                  { value: "all", label: "All", count: mine.length },
                  { value: "doing", label: "In progress", count: totals.doing },
                  { value: "todo", label: "Not started", count: totals.todo },
                  { value: "done", label: "Finished", count: totals.done },
                ]}
              />
            </div>
          </div>

          {shown.length ? (
            <div className="list-grid">
              {shown.map((item) => (
                <ListCard key={item.list.id} list={item.list} stats={item.stats} />
              ))}
            </div>
          ) : (
            <div className="panel empty">
              <h3>Nothing here yet</h3>
              <p>No list is in this group. Pick another group above.</p>
            </div>
          )}
        </>
      ) : (
        <div className="panel empty">
          <h3>No sets yet</h3>
          <p>Follow a set, a Pokémon, a Trainer or a community list to start tracking it here.</p>
          <a className="btn primary" href={href.sets}>
            Browse sets
          </a>
        </div>
      )}
    </div>
  );
}
