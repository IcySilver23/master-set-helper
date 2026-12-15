import { useMemo, useState } from "react";
import { ListCard } from "../components/ListCard";
import { Chip, Icon, Modal, SearchField, Segmented } from "../components/ui";
import { computeStats, listCards } from "../lib/catalog";
import { COMMUNITY, listFromCommunity } from "../lib/community";
import { defaultConfig, makeId, setList } from "../lib/collection";
import { num, pct } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href, navigate } from "../lib/router";
import type { MasterList } from "../lib/types";

type ShelfGroup = "all" | "species" | "trainer" | "era" | "recipe";

export function Community({ catalog, store, updateStore }: ViewProps) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ShelfGroup>("all");

  // A short way to reach one shelf: a search box and a small group filter.
  const shelves = useMemo(() => {
    const text = query.trim().toLowerCase();
    return COMMUNITY.filter((pick) => {
      if (group !== "all" && pick.kind !== group) return false;
      if (!text) return true;
      return `${pick.title} ${pick.subtitle} ${pick.description} ${pick.author}`.toLowerCase().includes(text);
    });
  }, [query, group]);

  const recipes = useMemo(
    () =>
      shelves.map((pick) => {
        const preview = listFromCommunity(pick);
        const entries = listCards(catalog, preview, store);
        const stats = computeStats(entries, store);
        const added = store.lists.find((list) => list.recipeId === pick.id);
        return { pick, stats, added, cards: entries.length };
      }),
    [catalog, store, shelves],
  );

  const mine = useMemo(
    () =>
      store.lists.map((list) => ({
        list,
        stats: computeStats(listCards(catalog, list, store), store),
      })),
    [catalog, store],
  );

  const custom = mine.filter((entry) => entry.list.kind === "custom");

  const create = () => {
    const name = title.trim();
    if (!name) return;
    const list: MasterList = {
      id: makeId("custom"),
      kind: "custom",
      title: name,
      subtitle: note.trim() || "A custom master set",
      description: note.trim() || undefined,
      keys: [],
      exclude: [],
      config: defaultConfig("bloom"),
      createdAt: Date.now(),
    };
    updateStore((state) => setList(state, list));
    setCreating(false);
    setTitle("");
    setNote("");
    navigate(href.list(list.id));
  };

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Community & custom</span>
        <h1>Master sets made by collectors</h1>
        <p>
          Start from a curated list, or build your own from any card in the catalog. Lists update as you tick off
          printings.
        </p>
        <div className="head-actions">
          <button type="button" className="btn primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={15} /> New custom list
          </button>
        </div>
      </header>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Curated shelves</h2>
            <p>
              {shelves.length === COMMUNITY.length
                ? `${num(COMMUNITY.length)} lists the community keeps coming back to.`
                : `${num(shelves.length)} of ${num(COMMUNITY.length)} lists.`}
            </p>
          </div>
        </div>
        <div className="shelf-tools">
          <SearchField value={query} onChange={setQuery} placeholder="Find a shelf, like rainbow or gold star" />
          <Segmented
            value={group}
            onChange={setGroup}
            options={[
              { value: "all", label: "All", count: COMMUNITY.length },
              { value: "recipe", label: "Subsets" },
              { value: "species", label: "Pokémon" },
              { value: "trainer", label: "Trainers" },
              { value: "era", label: "Eras" },
            ]}
          />
        </div>
        {!recipes.length ? <p className="shelf-empty">No shelf matches that search.</p> : null}
        <div className="community-grid">
          {recipes.map(({ pick, stats, added, cards }) => (
            <article className="community-card panel" key={pick.id}>
              <div className="community-top">
                <Chip tone="accent">
                  {pick.kind === "species"
                    ? "Pokémon"
                    : pick.kind === "trainer"
                      ? "Trainers"
                      : pick.kind === "recipe"
                        ? "Subset"
                        : "Era"}
                </Chip>
                <span className="likes">
                  <Icon name="star-fill" size={12} /> {num(pick.likes)}
                </span>
              </div>
              <h3>{pick.title}</h3>
              <p className="community-sub">{pick.subtitle}</p>
              <p className="community-desc">{pick.description}</p>
              <div className="community-meta">
                <span>{num(cards)} cards</span>
                <span className="dot-sep" />
                <span>{num(stats.slots)} printings</span>
                {added ? (
                  <>
                    <span className="dot-sep" />
                    <span>{pct(stats.ownedSlots, stats.slots)}% done</span>
                  </>
                ) : null}
              </div>
              <div className="community-foot">
                <span className="author">by {pick.author}</span>
                <a className="btn small" href={href.shelf(pick.id)}>
                  Preview
                </a>
                {added ? (
                  <a className="btn small" href={href.list(added.id)}>
                    Open
                  </a>
                ) : (
                  <button
                    type="button"
                    className="btn small primary"
                    onClick={() => {
                      const list = listFromCommunity(pick);
                      updateStore((state) => setList(state, list));
                      navigate(href.list(list.id));
                    }}
                  >
                    <Icon name="plus" size={13} /> Add list
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Your lists</h2>
            <p>Every master set you follow, in one place.</p>
          </div>
          <button type="button" className="link" onClick={() => setCreating(true)}>
            <Icon name="plus" size={14} /> New list
          </button>
        </div>
        {mine.length ? (
          <div className="list-grid">
            {mine.map((item) => (
              <ListCard key={item.list.id} list={item.list} stats={item.stats} />
            ))}
          </div>
        ) : (
          <div className="panel empty">
            <h3>Nothing yet</h3>
            <p>Add a curated shelf, or start a custom list of your own.</p>
          </div>
        )}
        {custom.length ? <p className="page-note">{custom.length} custom lists in this browser.</p> : null}
      </section>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New custom master set"
        subtitle="Name it now, then pick cards from any set."
      >
        <div className="form">
          <label className="field">
            <span>Name</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="My chase binder" autoFocus />
          </label>
          <label className="field">
            <span>Description (optional)</span>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder="What goes in this list?" />
          </label>
          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={() => setCreating(false)}>
              Cancel
            </button>
            <button type="button" className="btn primary" onClick={create} disabled={!title.trim()}>
              Create list
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
