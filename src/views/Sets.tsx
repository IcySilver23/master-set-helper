import { useMemo, useState } from "react";
import { Bar, Chip, Icon, Ring, SearchField, SetLogo } from "../components/ui";
import { ACCENTS, computeStats, listCards } from "../lib/catalog";
import { defaultConfig, makeId, setList } from "../lib/collection";
import { num, pct } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";
import type { MasterList, SetInfo } from "../lib/types";

type SortKey = "new" | "old" | "name" | "progress";

export function Sets({ catalog, store, updateStore }: ViewProps) {
  const [series, setSeries] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("new");

  const progress = useMemo(() => {
    const map = new Map<string, { owned: number; total: number; pct: number }>();
    for (const list of store.lists) {
      if (list.kind !== "set" || !list.setId) continue;
      const stats = computeStats(listCards(catalog, list, store), store);
      map.set(list.setId, {
        owned: stats.ownedSlots,
        total: stats.slots,
        pct: pct(stats.ownedSlots, stats.slots),
      });
    }
    return map;
  }, [catalog, store]);

  const startSet = (set: SetInfo) => {
    const accents = Object.keys(ACCENTS);
    const list: MasterList = {
      id: makeId("set"),
      kind: "set",
      setId: set.id,
      title: set.name,
      subtitle: `${set.series} · ${set.total} cards`,
      exclude: [],
      config: defaultConfig(accents[set.index % accents.length]),
      createdAt: Date.now(),
    };
    updateStore((state) =>
      state.lists.some((entry) => entry.kind === "set" && entry.setId === set.id) ? state : setList(state, list),
    );
  };

  const seriesList = useMemo(() => {
    const counts = new Map<string, number>();
    catalog.sets.forEach((set) => counts.set(set.series, (counts.get(set.series) ?? 0) + 1));
    return [...counts.entries()];
  }, [catalog]);

  const sets = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = catalog.sets.filter((set) => {
      if (series !== "all" && set.series !== series) return false;
      if (q && !`${set.name} ${set.code} ${set.series}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "old") return a.released.localeCompare(b.released);
      if (sort === "progress") {
        return (progress.get(b.id)?.pct ?? -1) - (progress.get(a.id)?.pct ?? -1);
      }
      return b.released.localeCompare(a.released);
    });
  }, [catalog, progress, query, series, sort]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Official sets</span>
          <h1>Every set, printing by printing</h1>
          <p>
            {num(catalog.sets.length)} English sets and {num(catalog.cards.length)} cards. Open a set to see its
            checklist, or keep reading for the master set rules.
          </p>
        </div>
      </header>

      <div className="series-row">
        <button type="button" className={`series${series === "all" ? " active" : ""}`} onClick={() => setSeries("all")}>
          All
          <em>{catalog.sets.length}</em>
        </button>
        {seriesList.map(([name, count]) => (
          <button key={name} type="button" className={`series${series === name ? " active" : ""}`} onClick={() => setSeries(name)}>
            {name}
            <em>{count}</em>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <SearchField value={query} onChange={setQuery} placeholder="Search sets, codes, series" />
        <div className="controls">
          <label className="select">
            <span>Sort</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="name">Name A–Z</option>
              <option value="progress">Most complete</option>
            </select>
          </label>
          <span className="result-count">{num(sets.length)} sets</span>
        </div>
      </div>

      <div className="set-grid">
        {sets.map((set) => {
          const done = progress.get(set.id);
          return (
            <article className="set-tile panel" key={set.id}>
              <a className="set-tile-hit" href={href.set(set.id)}>
                <div className="set-tile-head">
                  <SetLogo id={set.id} logo={set.logo} />
                  {done ? <Ring value={done.pct} size={44} stroke={4} /> : null}
                </div>
                <h3 className="set-name">{set.name}</h3>
                <div className="set-tile-meta">
                  <Chip>{set.series}</Chip>
                  <span>{set.released.slice(0, 4)}</span>
                </div>
                <div className="set-counts">
                  <strong>{num(set.total)}</strong> cards
                  <span className="dot-sep" />
                  {num(set.printed)} + {num(set.total - set.printed)} secret
                </div>
              </a>
              {done ? (
                <a className="set-tile-state" href={href.set(set.id)}>
                  <Bar owned={done.owned} total={done.total} small />
                  <div className="set-tile-foot">
                    <span>{done.pct}% master</span>
                    <span>
                      {num(done.owned)} / {num(done.total)}
                    </span>
                  </div>
                </a>
              ) : (
                <div className="set-tile-state">
                  <div className="set-tile-foot">
                    <button
                      type="button"
                      className="btn small primary"
                      onClick={() => startSet(set)}
                      aria-label={`Start ${set.name} master set`}
                    >
                      <Icon name="plus" size={13} /> Start set
                    </button>
                    <span className="muted">Not followed</span>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      {!sets.length ? (
        <div className="empty panel">
          <h3>No sets match</h3>
          <p>Try another series or a shorter search.</p>
        </div>
      ) : null}
    </div>
  );
}
