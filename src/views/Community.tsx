import { useMemo, useState } from "react";
import { ListCard } from "../components/ListCard";
import { NewCustomList } from "../components/NewCustomList";
import { Chip, Icon, SearchField, Segmented } from "../components/ui";
import { computeStats, listCards } from "../lib/catalog";
import { approveUpload, deleteUpload, type UploadRow } from "../lib/backend";
import { COMMUNITY, listFromCommunity } from "../lib/community";
import { setList } from "../lib/collection";
import { num, pct } from "../lib/format";
import { CREATE_CUSTOM_SET_LABEL, type ViewProps } from "../lib/props";
import { href, navigate } from "../lib/router";

type ShelfGroup = "all" | "species" | "trainer" | "era" | "recipe";

// Only show a group button when at least one shelf belongs to that group.
const GROUPS = (
  [
    { value: "recipe", label: "Subsets" },
    { value: "species", label: "Pokémon" },
    { value: "trainer", label: "Trainers" },
    { value: "era", label: "Eras" },
  ] as { value: ShelfGroup; label: string }[]
).filter((entry) => COMMUNITY.some((pick) => pick.kind === entry.value));

export function Community({ catalog, store, updateStore, account, shelves: shared, openAccount }: ViewProps) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ShelfGroup>("all");
  const [modError, setModError] = useState<string | null>(null);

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

  const uploads = useMemo(
    () =>
      shared.approved.map((pick) => {
        const preview = listFromCommunity(pick);
        const entries = listCards(catalog, preview, store);
        const stats = computeStats(entries, store);
        const added = store.lists.find((list) => list.recipeId === pick.id);
        return { pick, stats, added, cards: entries.length };
      }),
    [catalog, store, shared.approved],
  );

  const approve = (row: UploadRow) => {
    setModError(null);
    approveUpload(row)
      .then(shared.reload)
      .catch((cause: unknown) => setModError(cause instanceof Error ? cause.message : String(cause)));
  };

  const remove = (row: UploadRow, ask: boolean) => {
    if (ask && !window.confirm(`Remove "${row.title}" from Community?`)) return;
    setModError(null);
    deleteUpload(row.id)
      .then(shared.reload)
      .catch((cause: unknown) => setModError(cause instanceof Error ? cause.message : String(cause)));
  };

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Community & custom sets</span>
        <h1>Master sets made by collectors</h1>
        <p>
          Start from an official list, or build a custom set from any card in the catalog. Sets update as you tick off
          printings.
        </p>
        <div className="head-actions">
          <button type="button" className="btn primary" onClick={() => setCreating(true)}>
            <Icon name="plus" size={15} /> {CREATE_CUSTOM_SET_LABEL}
          </button>
        </div>
      </header>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Official lists</h2>
            <p>
              {shelves.length === COMMUNITY.length
                ? `Made by Master Set Helper. ${num(COMMUNITY.length)} lists for your binder.`
                : `${num(shelves.length)} of ${num(COMMUNITY.length)} official lists.`}
            </p>
          </div>
        </div>
        <div className="shelf-tools">
          <SearchField value={query} onChange={setQuery} placeholder="Find a shelf, like rainbow or gold star" />
          <Segmented
            value={group}
            onChange={setGroup}
            options={[{ value: "all", label: "All", count: COMMUNITY.length }, ...GROUPS]}
          />
        </div>
        {!recipes.length ? <p className="shelf-empty">No shelf matches that search.</p> : null}
        <div className="community-grid">
          {recipes.map(({ pick, stats, added, cards }) => (
            <article className="community-card panel" key={pick.id}>
              <div className="community-top">
                <div className="community-tags">
                  <Chip tone="accent">
                    {pick.kind === "species"
                      ? "Pokémon"
                      : pick.kind === "trainer"
                        ? "Trainers"
                        : pick.kind === "illustrator"
                          ? "Illustrators"
                          : pick.kind === "recipe"
                            ? "Subset"
                            : "Era"}
                  </Chip>
                  {pick.official ? (
                    <Chip tone="official">
                      <Icon name="check" size={11} /> Official
                    </Chip>
                  ) : null}
                </div>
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
            <h2>Community uploads</h2>
            <p>
              {uploads.length
                ? `${num(uploads.length)} set${uploads.length === 1 ? "" : "s"} shared by people here, checked by the site owner.`
                : "Sets that people share show up here after the site owner approves them."}
            </p>
          </div>
          {account.ready ? (
            account.user ? (
              <span className="muted small">Sharing as {account.user.name}</span>
            ) : (
              <button type="button" className="link" onClick={openAccount}>
                Sign in to share
              </button>
            )
          ) : null}
        </div>
        {uploads.length ? (
          <div className="community-grid">
            {uploads.map(({ pick, stats, added, cards }) => (
              <article className="community-card panel" key={pick.id}>
                <div className="community-top">
                  <Chip tone="accent">Shared set</Chip>
                </div>
                <h3>{pick.title}</h3>
                {pick.subtitle ? <p className="community-sub">{pick.subtitle}</p> : null}
                {pick.description ? <p className="community-desc">{pick.description}</p> : null}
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
                  {pick.ownerId ? (
                    <a className="author author-link" href={href.profile(pick.ownerId)} title="View profile">
                      by {pick.author}
                    </a>
                  ) : (
                    <span className="author">by {pick.author}</span>
                  )}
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
        ) : null}
      </section>

      {account.moderator ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Waiting for approval</h2>
              <p>Only you can see this set. Approve an upload to show it to everyone.</p>
            </div>
            <Chip tone={shared.pending.length ? "warn" : "muted"}>{shared.pending.length}</Chip>
          </div>
          {modError ? <p className="form-error">{modError}</p> : null}
          {shared.pending.length ? (
            <div className="upload-list">
              {shared.pending.map((row) => (
                <article className="panel upload-row" key={row.id}>
                  <div className="upload-info">
                    <h3>{row.title}</h3>
                    <p className="muted small">
                      by{" "}
                      <a className="author-link" href={href.profile(row.ownerId)}>
                        {row.author}
                      </a>
                      {row.subtitle ? ` · ${row.subtitle}` : ""}
                      {row.description ? ` · ${row.description}` : ""}
                    </p>
                  </div>
                  <div className="upload-actions">
                    <a className="btn small" href={href.shelf(`upload:${row.id}`)}>
                      Preview
                    </a>
                    <button type="button" className="btn small primary" onClick={() => approve(row)}>
                      <Icon name="check" size={13} /> Approve
                    </button>
                    <button type="button" className="btn small danger" onClick={() => remove(row, true)}>
                      <Icon name="trash" size={13} /> Reject
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="page-note">No uploads wait for approval.</p>
          )}
        </section>
      ) : null}

      {account.user && shared.mine.length ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Your uploads</h2>
              <p>Sets you sent to Community.</p>
            </div>
          </div>
          {modError ? <p className="form-error">{modError}</p> : null}
          <div className="upload-list">
            {shared.mine.map((row) => (
              <article className="panel upload-row" key={row.id}>
                <div className="upload-info">
                  <h3>{row.title}</h3>
                  <p className="muted small">
                    by{" "}
                    <a className="author-link" href={href.profile(row.ownerId)}>
                      {row.author}
                    </a>
                    {row.subtitle ? ` · ${row.subtitle}` : ""}
                  </p>
                </div>
                <Chip tone={row.approved ? "good" : "warn"}>{row.approved ? "Live" : "Waiting for approval"}</Chip>
                <div className="upload-actions">
                  <a className="btn small" href={href.shelf(`upload:${row.id}`)}>
                    Preview
                  </a>
                  <button type="button" className="btn small danger" onClick={() => remove(row, true)}>
                    <Icon name="trash" size={13} /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Your sets</h2>
            <p>Every master set you follow, in one place.</p>
          </div>
          <button type="button" className="link" onClick={() => setCreating(true)}>
            <Icon name="plus" size={14} /> {CREATE_CUSTOM_SET_LABEL}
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
            <p>Add an official list, or create a custom set of your own.</p>
          </div>
        )}
        {custom.length ? (
          <p className="page-note">
            {custom.length} custom {custom.length === 1 ? "set" : "sets"} in this browser.
          </p>
        ) : null}
      </section>

      <NewCustomList open={creating} onClose={() => setCreating(false)} updateStore={updateStore} />
    </div>
  );
}
