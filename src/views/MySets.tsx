import { useEffect, useMemo, useState } from "react";
import { ListCard, type ListCost } from "../components/ListCard";
import { NewCustomList } from "../components/NewCustomList";
import { Icon, Segmented } from "../components/ui";
import { baseVariants, computeStats, listCards } from "../lib/catalog";
import { num, pct } from "../lib/format";
import { finishCost, loadPriceBook, type SetPrices } from "../lib/prices";
import { CREATE_CUSTOM_SET_LABEL, type ViewProps } from "../lib/props";
import { href } from "../lib/router";
import { useSoldPrices } from "../lib/useSoldPrices";

type Shelf = "all" | "doing" | "todo" | "done";

export function MySets({ catalog, store, updateStore }: ViewProps) {
  const [shelf, setShelf] = useState<Shelf>("all");
  const [creating, setCreating] = useState(false);

  const mine = useMemo(
    () =>
      store.lists
        .map((list) => {
          const entries = listCards(catalog, list, store);
          return { list, entries, stats: computeStats(entries, store) };
        })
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

  // The price files of every set in these lists, joined into one book.
  const setIds = useMemo(() => {
    const ids: string[] = [];
    for (const item of mine) for (const entry of item.entries) if (!ids.includes(entry.set.id)) ids.push(entry.set.id);
    return ids;
  }, [mine]);

  const [prices, setPrices] = useState<SetPrices | null>(null);
  useEffect(() => {
    let alive = true;
    if (!setIds.length) {
      setPrices(null);
      return;
    }
    loadPriceBook(setIds).then((next) => {
      if (alive) setPrices(next);
    });
    return () => {
      alive = false;
    };
  }, [setIds]);

  // Sold prices from other sites for printings TCGplayer does not list.
  const soldPrices = useSoldPrices();

  // What each followed list still costs at market price.
  const costs = useMemo(() => {
    const out = new Map<string, ListCost>();
    if (!prices) return out;
    for (const item of mine) {
      let missing = 0;
      let priced = 0;
      let unpriced = 0;
      let sold = 0;
      for (const entry of item.entries) {
        const need = finishCost(
          prices,
          entry.card.key,
          entry.variants,
          store.collection[entry.card.key],
          soldPrices,
          baseVariants(entry.card, entry.set),
        );
        missing += need.missing;
        priced += need.priced;
        unpriced += need.unpriced;
        sold += need.sold;
      }
      out.set(item.list.id, { missing, priced, unpriced, sold });
    }
    return out;
  }, [prices, soldPrices, mine, store.collection]);

  const shown = shelf === "all" ? mine : mine.filter((item) => item.state === shelf);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">My sets</span>
          <h1>Your followed sets</h1>
          <p>
            Every set, Pokémon, Trainer, illustrator and community list you follow, with its progress. Add more from
            the Sets, Pokémon, Trainers, Illustrators and Community tabs.
          </p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={15} /> {CREATE_CUSTOM_SET_LABEL}
          </button>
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
                <ListCard
                  key={item.list.id}
                  list={item.list}
                  stats={item.stats}
                  cost={costs.get(item.list.id) ?? null}
                />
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
          <p>Follow a set, a Pokémon, a Trainer, an illustrator or a community list to start tracking it here.</p>
          <a className="btn" href={href.sets}>
            Browse sets
          </a>
        </div>
      )}

      <NewCustomList open={creating} onClose={() => setCreating(false)} updateStore={updateStore} />
    </div>
  );
}
