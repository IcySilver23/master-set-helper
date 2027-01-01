import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CardRow, CardSheet, Pocket } from "../components/Cards";
import { CardPicker } from "../components/Picker";
import { PublishModal } from "../components/Publish";
import { accentStyle, Bar, Chip, Empty, Icon, Ring, SearchField, Segmented, SetLogo } from "../components/ui";
import {
  ACCENTS,
  baseVariants,
  classicCollectionCards,
  classicCollectionSet,
  computeStats,
  listCards,
  setPromoCards,
  supportsCameos,
  variantLabel,
} from "../lib/catalog";
import {
  makeId,
  moveCardKey,
  patchList,
  patchListConfig,
  setList,
  setListOrder,
  wantMissing,
} from "../lib/collection";
import { download, num, pct } from "../lib/format";
import {
  cardPrice,
  finishCost,
  loadSetLinks,
  loadSetPrices,
  money,
  priceDate,
  printingPrice,
  productUrl,
  soldPrice,
  type SetPrices,
  type SoldPrice,
  type SoldPrices,
} from "../lib/prices";
import { kindLabel, type ViewProps } from "../lib/props";
import { href, navigate } from "../lib/router";
import type { MasterList, ResolvedCard, Store } from "../lib/types";
import { useBinderDrag } from "../lib/useBinderDrag";
import { useSoldPrices } from "../lib/useSoldPrices";

type Filter = "all" | "missing" | "owned" | "wanted" | "dupes";

// A binder page holds nine pockets: three rows of three.
const PAGE_SIZE = 9;

function isOwnedAny(entry: ResolvedCard, store: Store): boolean {
  const own = store.collection[entry.card.key] ?? {};
  return entry.variants.some((variant) => (own[variant] ?? 0) > 0);
}

function isOwnedAll(entry: ResolvedCard, store: Store): boolean {
  const own = store.collection[entry.card.key] ?? {};
  return entry.variants.every((variant) => (own[variant] ?? 0) > 0);
}

function hasWanted(entry: ResolvedCard, store: Store): boolean {
  const wants = store.wants[entry.card.key] ?? [];
  return entry.variants.some((variant) => wants.includes(variant));
}

function hasDupe(entry: ResolvedCard, store: Store): boolean {
  const own = store.collection[entry.card.key] ?? {};
  return Object.values(own).some((qty) => qty > 1);
}

// One pocket in split mode is one printing, so it shows that printing's price.
// A recorded sale from another site shows only when TCGplayer has no price for
// that printing. In normal mode the pocket shows the card's cheapest printing.
function entryPrice(
  entry: ResolvedCard,
  prices: SetPrices | null,
  soldPrices: SoldPrices | null,
): { price: number | null; sold: SoldPrice | null } {
  if (!entry.split) {
    return { price: prices ? cardPrice(prices, entry.card.key) : null, sold: null };
  }
  const variant = entry.variants[0];
  const price = prices ? printingPrice(prices, entry.card.key, variant, baseVariants(entry.card, entry.set)) : null;
  if (price != null) return { price, sold: null };
  return { price: null, sold: soldPrice(soldPrices, entry.card.key, variant) };
}

export function MasterSet({
  catalog,
  store,
  actions,
  updateStore,
  account,
  shelves,
  openAccount,
  list,
  tracked,
  onFollow,
  backHref,
}: ViewProps & { list: MasterList; tracked: boolean; onFollow?: () => void; backHref?: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(150);
  const [pageNo, setPageNo] = useState(0);
  const [settings, setSettings] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  const entries = useMemo(() => listCards(catalog, list, store), [catalog, list, store.overrides]);
  const stats = useMemo(() => computeStats(entries, store), [entries, store]);
  // Every printing kind in this list, even when switched off. The toggle list
  // uses this, so a kind can always be switched back on.
  const allEntries = useMemo(() => {
    const probe: MasterList = { ...list, config: { ...list.config, variants: {}, split: false } };
    return listCards(catalog, probe, store);
  }, [catalog, list, store.overrides]);
  const allStats = useMemo(() => computeStats(allEntries, store), [allEntries, store]);

  // Prices arrive per set. Every list shows prices, so a list that spans sets
  // reads the price file of each set it holds and joins them into one book.
  // Card links come from a small file per set, so a list can read many.
  const [prices, setPrices] = useState<SetPrices | null>(null);
  // Sold prices from other sites come from their own file, apart from the
  // TCGplayer price files.
  const soldPrices = useSoldPrices();
  const [linksBySet, setLinksBySet] = useState<Record<string, Record<string, number>>>({});
  const priceSets = useMemo(() => {
    const ids: string[] = [];
    for (const entry of entries) if (!ids.includes(entry.set.id)) ids.push(entry.set.id);
    return ids;
  }, [entries]);

  useEffect(() => {
    let alive = true;
    setPrices(null);
    if (!priceSets.length) return;
    void (async () => {
      const rows = await Promise.all(priceSets.map((id) => loadSetPrices(id)));
      if (!alive) return;
      const merged: SetPrices = { updated: "", prices: {} };
      for (const row of rows) {
        if (!row) continue;
        if (row.updated > merged.updated) merged.updated = row.updated;
        Object.assign(merged.prices, row.prices);
      }
      setPrices(Object.keys(merged.prices).length ? merged : null);
    })();
    return () => {
      alive = false;
    };
  }, [priceSets]);

  // What the printings you still need cost at market price, and the whole set.
  const cost = useMemo(() => {
    if (!prices) return null;
    let missing = 0;
    let full = 0;
    let priced = 0;
    let unpriced = 0;
    let sold = 0;
    let missingSlots = 0;
    for (const entry of entries) {
      const own = store.collection[entry.card.key];
      const cardVariants = baseVariants(entry.card, entry.set);
      const need = finishCost(prices, entry.card.key, entry.variants, own, soldPrices, cardVariants);
      const whole = finishCost(prices, entry.card.key, entry.variants, null, soldPrices, cardVariants);
      missing += need.missing;
      full += whole.missing;
      priced += need.priced;
      unpriced += need.unpriced;
      sold += need.sold;
      missingSlots += need.priced + need.unpriced;
    }
    return { missing, full, priced, unpriced, missingSlots, sold };
  }, [prices, soldPrices, entries, store.collection]);

  useEffect(() => {
    setLimit(150);
    setPageNo(0);
  }, [filter, query, list.id]);

  const promoCount = useMemo(
    () => (list.kind === "set" && list.setId ? setPromoCards(catalog, list.setId).length : 0),
    [catalog, list.kind, list.setId],
  );
  const promosOn = list.kind === "set" && list.config.promos && promoCount > 0;
  const classicCount = useMemo(
    () => (list.kind === "set" && list.setId ? classicCollectionCards(catalog, list.setId).length : 0),
    [catalog, list.kind, list.setId],
  );
  const classicOn = list.kind === "set" && list.config.classic && classicCount > 0;

  // Count the cameo cards the list would hold with the option on. This uses
  // listCards so hidden cards and switched-off printings match the list.
  const cameoCount = useMemo(() => {
    if (!supportsCameos(list.kind)) return 0;
    const probe: MasterList = list.config.cameo ? list : { ...list, config: { ...list.config, cameo: true } };
    const keys = new Set<string>();
    for (const entry of listCards(catalog, probe, store)) {
      if (entry.cameo) keys.add(entry.card.key);
    }
    return keys.size;
  }, [catalog, list, store.overrides]);

  const base = useMemo(() => entries.filter((entry) => !entry.isSecret), [entries]);
  const baseOwned = useMemo(() => base.filter((entry) => isOwnedAny(entry, store)).length, [base, store]);

  const counts = useMemo(
    () => ({
      all: entries.length,
      missing: entries.filter((entry) => !isOwnedAll(entry, store)).length,
      owned: entries.filter((entry) => isOwnedAll(entry, store)).length,
      wanted: entries.filter((entry) => hasWanted(entry, store)).length,
      dupes: entries.filter((entry) => hasDupe(entry, store)).length,
    }),
    [entries, store],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list_ = entries.filter((entry) => {
      if (q && !`${entry.card.name} ${entry.card.number} ${entry.set.name}`.toLowerCase().includes(q)) return false;
      switch (filter) {
        case "missing":
          return !isOwnedAll(entry, store);
        case "owned":
          return isOwnedAll(entry, store);
        case "wanted":
          return hasWanted(entry, store);
        case "dupes":
          return hasDupe(entry, store);
        default:
          return true;
      }
    });
    return list_;
  }, [entries, filter, query, store]);

  // The sets whose card links this page needs: the one set, or every set on
  // screen for a list that spans sets.
  const linkSets = useMemo(() => {
    if (list.kind === "set") {
      if (!list.setId) return [];
      const classic = classicOn ? classicCollectionSet(catalog, list.setId)?.id : undefined;
      return classic ? [list.setId, classic] : [list.setId];
    }
    const ids: string[] = [];
    for (const entry of visible.slice(0, limit)) {
      if (!ids.includes(entry.set.id)) ids.push(entry.set.id);
    }
    return ids;
  }, [catalog, list.kind, list.setId, classicOn, visible, limit]);

  useEffect(() => {
    const todo = linkSets.filter((id) => !(id in linksBySet)).slice(0, 24);
    if (!todo.length) return;
    let alive = true;
    void (async () => {
      const found: Record<string, Record<string, number>> = {};
      for (let i = 0; i < todo.length; i += 6) {
        const batch = todo.slice(i, i + 6);
        const rows = await Promise.all(batch.map((id) => loadSetLinks(id)));
        // An empty record marks a set with no links, so it is not read twice.
        batch.forEach((id, index) => {
          found[id] = rows[index] ?? {};
        });
      }
      if (alive) setLinksBySet((prev) => ({ ...prev, ...found }));
    })();
    return () => {
      alive = false;
    };
  }, [linkSets, linksBySet]);

  const linkOf = (entry: ResolvedCard): string | undefined =>
    productUrl(linksBySet[entry.set.id]?.[entry.card.key]) ?? undefined;

  const pages = useMemo(() => {
    const out: ResolvedCard[][] = [];
    for (let i = 0; i < visible.length; i += PAGE_SIZE) out.push(visible.slice(i, i + PAGE_SIZE));
    return out;
  }, [visible]);
  const pageCount = pages.length;
  const pageIndex = Math.min(pageNo, Math.max(0, pageCount - 1));

  // Drag or keyboard-move pockets right in the binder for a tracked custom
  // set. Duplicate rows from split printings would move together, so moving
  // waits until that option is off.
  const { binderOrderKeys, uniqueEntries } = useMemo(() => {
    const seen = new Set<string>();
    const shown: string[] = [];
    for (const entry of entries) {
      if (seen.has(entry.card.key)) continue;
      seen.add(entry.card.key);
      shown.push(entry.card.key);
    }
    return {
      binderOrderKeys: [...shown, ...(list.keys ?? []).filter((key) => !seen.has(key))],
      uniqueEntries: entries.length === shown.length,
    };
  }, [entries, list.keys]);
  const canDragBinder =
    tracked &&
    list.kind === "custom" &&
    list.config.layout === "grid" &&
    visible.length >= 2 &&
    uniqueEntries;
  const focusKeyRef = useRef<string | null>(null);

  const commitBinderOrder = (nextKeys: string[], key: string) => {
    const entry = entries.find((item) => item.card.key === key);
    updateStore((state) => setListOrder(state, list.id, nextKeys));
    if (entry) {
      const position = nextKeys.indexOf(key);
      setStatus(
        `${entry.card.name} (${entry.set.name} #${entry.card.number}) moved to position ${Math.min(position + 1, entries.length)} of ${entries.length}.`,
      );
    }
  };

  const moveBinderKey = (key: string, dir: number) => {
    const pos = visible.findIndex((entry) => entry.card.key === key);
    const target = visible[pos + dir];
    if (pos < 0 || !target) return;
    const nextKeys = moveCardKey(binderOrderKeys, key, target.card.key, dir > 0);
    if (nextKeys.length === binderOrderKeys.length && nextKeys.every((item, index) => item === binderOrderKeys[index])) return;
    focusKeyRef.current = key;
    commitBinderOrder(nextKeys, key);
    const nextPage = Math.floor((pos + dir) / PAGE_SIZE);
    if (nextPage !== pageIndex && nextPage >= 0 && nextPage < pageCount) setPageNo(nextPage);
  };

  const handlePocketKeyDown = (key: string, event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (!event.altKey) return;
    const dir =
      event.key === "ArrowLeft" || event.key === "ArrowUp"
        ? -1
        : event.key === "ArrowRight" || event.key === "ArrowDown"
          ? 1
          : 0;
    if (!dir) return;
    event.preventDefault();
    moveBinderKey(key, dir);
  };

  const { dragKey, drop, startDrag, allowClick } = useBinderDrag({
    enabled: canDragBinder,
    orderKeys: binderOrderKeys,
    endKey: canDragBinder ? visible[visible.length - 1]?.card.key ?? null : null,
    pageIndex,
    pageCount,
    setPageNo,
    onMove: commitBinderOrder,
  });

  useEffect(() => {
    const key = focusKeyRef.current;
    if (!key) return;
    focusKeyRef.current = null;
    const button = document.querySelector<HTMLButtonElement>(
      `.pocket-slot[data-binder-key="${CSS.escape(key)}"] .pocket`,
    );
    button?.focus();
  }, [pageIndex, list.keys, visible]);

  const open = openKey ? entries.find((entry) => entry.renderKey === openKey) ?? null : null;
  const set = list.kind === "set" && list.setId ? catalog.sets.find((entry) => entry.id === list.setId) : undefined;
  const reverse = stats.variants.find((variant) => variant.kind === "reverse");
  const value = pct(stats.ownedSlots, stats.slots);
  const back =
    backHref ??
    (list.kind === "set"
      ? href.sets
      : list.kind === "species"
        ? href.pokemon
        : list.kind === "trainer"
          ? href.trainers
          : list.kind === "illustrator"
            ? href.illustrators
            : href.community);

  const toggleVariant = (key: string, variant: string) => actions.toggleOwned(key, variant);

  const removeEntry = (entry: ResolvedCard) => {
    if (!tracked) return;
    if (list.kind === "custom") {
      updateStore((state) =>
        patchList(state, list.id, { keys: (list.keys ?? []).filter((key) => key !== entry.card.key) }),
      );
    } else {
      updateStore((state) => patchList(state, list.id, { exclude: [...(list.exclude ?? []), entry.card.key] }));
    }
    setOpenKey(null);
  };

  const exportCsv = () => {
    const header = ["Set", "Number", "Card", "Rarity", "Printing", "Owned", "Copies", "Wanted"];
    const rows: string[][] = [header];
    for (const entry of entries) {
      const own = store.collection[entry.card.key] ?? {};
      const wants = store.wants[entry.card.key] ?? [];
      for (const variant of entry.variants) {
        const qty = own[variant] ?? 0;
        rows.push([
          entry.set.name,
          entry.card.number,
          entry.card.name,
          entry.card.rarity || "Promo",
          variantLabel(variant),
          qty > 0 ? "Yes" : "No",
          String(qty),
          wants.includes(variant) ? "Yes" : "No",
        ]);
      }
    }
    const csv = rows
      .map((row) => row.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(","))
      .join("\n");
    download(`${list.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-checklist.csv`, csv, "text/csv");
  };

  const variantKinds = useMemo(() => {
    const kinds = new Set(["normal", "holofoil", "reverse", "firstEdition"]);
    allStats.variants.forEach((variant) => kinds.add(variant.kind));
    return [...kinds];
  }, [allStats.variants]);

  const track = () => {
    const next: MasterList = {
      ...list,
      id: makeId(list.kind),
      createdAt: Date.now(),
      config: { ...list.config },
    };
    updateStore((state) => setList(state, next));
  };

  return (
    <div className="page master" style={accentStyle(list.config.accent)}>
      <div className="crumbs">
        <a href={back} className="back">
          <Icon name="left" size={15} /> Back
        </a>
        <span className="crumb-kind">{kindLabel(list.kind)}</span>
        {tracked ? <Chip tone="good">Following</Chip> : <Chip>Preview</Chip>}
      </div>

      <header className="master-head">
        <div className="master-title">
          {set ? <SetLogo set={set} /> : null}
          <div>
            <h1>{list.title}</h1>
            <p className="master-sub">
              {list.subtitle ??
                (set
                  ? `${set.series} · ${set.printed} cards + ${set.total - set.printed} secret rares`
                  : `${num(stats.cards)} cards`)}
            </p>
            <div className="master-tags">
              {set ? <Chip>{set.released.slice(0, 4)}</Chip> : null}
              {set?.code ? <Chip>{set.code}</Chip> : null}
              <Chip>{num(stats.cards)} cards</Chip>
              <Chip>{num(stats.slots)} printings</Chip>
              {promosOn || classicOn || list.config.split ? <Chip tone="accent">Grandmaster</Chip> : null}
              {supportsCameos(list.kind) && list.config.cameo && cameoCount ? (
                <Chip tone="accent">{num(cameoCount)} cameos</Chip>
              ) : null}
              {list.official ? (
                <Chip tone="official">
                  <Icon name="check" size={11} /> Official
                </Chip>
              ) : null}
              {list.author ? <Chip tone="accent">by {list.author}</Chip> : null}
            </div>
            {list.description ? <p className="master-desc">{list.description}</p> : null}
          </div>
        </div>
        <div className="master-progress">
          <Ring value={value} size={104} stroke={8} sublabel="master" />
          <div className="master-progress-foot">
            <strong>
              {num(stats.ownedSlots)} / {num(stats.slots)}
            </strong>
            <span>printings collected</span>
          </div>
        </div>
      </header>

      <div className="master-actions">
        {!tracked ? (
          <button type="button" className="btn primary" onClick={onFollow ?? track}>
            <Icon name="plus" size={15} /> {onFollow ? "Add this list" : "Follow this master set"}
          </button>
        ) : null}
        <button type="button" className="btn" onClick={() => updateStore((state) => wantMissing(state, entries))}>
          <Icon name="star" size={15} /> Want all missing
        </button>
        <button type="button" className="btn" onClick={exportCsv}>
          <Icon name="download" size={15} /> Checklist CSV
        </button>
        {list.kind === "custom" && tracked ? (
          <button type="button" className="btn" onClick={() => setPicking(true)}>
            <Icon name="plus" size={15} /> Add cards
          </button>
        ) : null}
        {tracked && account.ready && !list.recipeId ? (
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (!account.user) {
                openAccount();
                return;
              }
              setNotice(null);
              setPublishing(true);
            }}
          >
            <Icon name="upload" size={15} /> Publish to Community
          </button>
        ) : null}
        <button
          type="button"
          className={`btn icon-only${settings ? " active" : ""}`}
          onClick={() => setSettings((openState) => !openState)}
          aria-label="Master set settings"
        >
          <Icon name="sliders" size={16} />
        </button>
      </div>

      {notice ? (
        <p className="master-notice">
          <Icon name="check" size={14} /> {notice}
        </p>
      ) : null}

      <div className="progress-grid">
        <div className="progress-card panel">
          <div className="progress-card-head">
            <span>Master set</span>
            <strong>{pct(stats.ownedSlots, stats.slots)}%</strong>
          </div>
          <Bar owned={stats.ownedSlots} total={stats.slots} />
          <span className="progress-note">
            {num(stats.ownedSlots)} of {num(stats.slots)} printings
          </span>
        </div>
        <div className="progress-card panel">
          <div className="progress-card-head">
            <span>Base cards</span>
            <strong>{pct(baseOwned, base.length)}%</strong>
          </div>
          <Bar owned={baseOwned} total={base.length} />
          <span className="progress-note">
            {num(baseOwned)} of {num(base.length)} cards
          </span>
        </div>
        <div className="progress-card panel">
          <div className="progress-card-head">
            <span>Reverse holos</span>
            <strong>{reverse ? pct(reverse.owned, reverse.total) : 0}%</strong>
          </div>
          <Bar owned={reverse?.owned ?? 0} total={reverse?.total ?? 0} />
          <span className="progress-note">
            {reverse ? `${num(reverse.owned)} of ${num(reverse.total)}` : "None in this set"}
          </span>
        </div>
        <div className="progress-card panel">
          <div className="progress-card-head">
            <span>Secret rares</span>
            <strong>{pct(stats.ownedSecrets, stats.secrets)}%</strong>
          </div>
          <Bar owned={stats.ownedSecrets} total={stats.secrets} />
          <span className="progress-note">
            {stats.secrets ? `${num(stats.ownedSecrets)} of ${num(stats.secrets)}` : "None in this set"}
          </span>
        </div>
        {prices ? (
          <div className="progress-card panel">
            <div className="progress-card-head">
              <span>Cost to finish</span>
              <strong>{cost && cost.priced ? money(cost.missing) : "—"}</strong>
            </div>
            <span className="progress-note">
              {cost && cost.priced
                ? `Market price of the ${num(cost.missingSlots)} printings you still need`
                : "No prices for these cards yet"}
            </span>
            {cost && cost.priced ? (
              <span className="progress-note">
                Whole {list.kind === "custom" || list.kind === "set" ? "set" : "list"} ≈ {money(cost.full)}
                {cost.unpriced ? ` · ${num(cost.unpriced)} not priced` : ""}
              </span>
            ) : null}
            <span className="progress-note">
              Market price, {priceDate(prices.updated)}
              {cost && cost.sold
                ? ` · includes ${num(cost.sold)} recorded sold ${cost.sold === 1 ? "price" : "prices"}`
                : ""}
            </span>
          </div>
        ) : null}
      </div>

      {settings ? (
        <div className="config panel">
          <div className="config-head">
            <h2>Customize this master set</h2>
            {tracked ? (
              <span className="muted">Saved to this browser</span>
            ) : (
              <span className="muted">Follow the set to save changes</span>
            )}
          </div>
          <div className="config-grid">
            <div className="config-group">
              <h4>View</h4>
              <Segmented
                value={list.config.layout}
                onChange={(layout) => tracked && updateStore((state) => patchListConfig(state, list.id, { layout }))}
                options={[
                  { value: "grid", label: "Binder" },
                  { value: "list", label: "Checklist" },
                ]}
              />
              <h4>Sort</h4>
              <Segmented
                value={list.config.sort}
                onChange={(sort) => tracked && updateStore((state) => patchListConfig(state, list.id, { sort }))}
                options={[
                  { value: "number" as const, label: "Number" },
                  { value: "name" as const, label: "Name" },
                  { value: "rarity" as const, label: "Rarity" },
                  ...(list.kind === "custom" ? [{ value: "manual" as const, label: "My order" }] : []),
                ]}
              />
              {list.kind === "custom" ? (
                <p className="config-note">Pick My order to keep your own arrangement. Drag cards in the binder to move them.</p>
              ) : null}
            </div>
            <div className="config-group">
              <h4>Accent</h4>
              <div className="swatches">
                {Object.entries(ACCENTS).map(([key, colors]) => (
                  <button
                    key={key}
                    type="button"
                    className={`swatch${list.config.accent === key ? " active" : ""}`}
                    style={{ background: `linear-gradient(135deg, ${colors.a}, ${colors.b})` }}
                    onClick={() => tracked && updateStore((state) => patchListConfig(state, list.id, { accent: key }))}
                    title={colors.label}
                    aria-label={colors.label}
                  />
                ))}
              </div>
              <h4>Printings counted</h4>
              <div className="toggles">
                {variantKinds.map((kind) => {
                  const count = allStats.variants.find((variant) => variant.kind === kind);
                  const on = list.config.variants[kind] !== false;
                  return (
                    <button
                      key={kind}
                      type="button"
                      className={`toggle-row${on ? " on" : ""}`}
                      onClick={() => {
                        if (!tracked) return;
                        updateStore((state) =>
                          patchListConfig(state, list.id, {
                            variants: { ...list.config.variants, [kind]: !on },
                          }),
                        );
                      }}
                      disabled={!tracked}
                    >
                      <span className={`switch${on ? " on" : ""}`} />
                      <span>{variantLabel(kind)}</span>
                      <em>{count ? num(count.total) : 0}</em>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="config-group">
              <h4>Grandmaster</h4>
              <p className="config-note">
                A grandmaster set adds the set promos and, where a set has one, the Classic Collection.
                It can count every printing on its own row.
              </p>
              {list.kind === "set" ? (
                <button
                  type="button"
                  className={`toggle-row${promosOn ? " on" : ""}`}
                  onClick={() =>
                    tracked && updateStore((state) => patchListConfig(state, list.id, { promos: !promosOn }))
                  }
                  disabled={!tracked || promoCount === 0}
                >
                  <span className={`switch${promosOn ? " on" : ""}`} />
                  <span>Include set promos</span>
                  <em>{num(promoCount)}</em>
                </button>
              ) : null}
              {list.kind === "set" && classicCount > 0 ? (
                <button
                  type="button"
                  className={`toggle-row${classicOn ? " on" : ""}`}
                  onClick={() =>
                    tracked && updateStore((state) => patchListConfig(state, list.id, { classic: !classicOn }))
                  }
                  disabled={!tracked}
                >
                  <span className={`switch${classicOn ? " on" : ""}`} />
                  <span>Include Classic Collection</span>
                  <em>{num(classicCount)}</em>
                </button>
              ) : null}
              <button
                type="button"
                className={`toggle-row${list.config.split ? " on" : ""}`}
                onClick={() =>
                  tracked &&
                  updateStore((state) => patchListConfig(state, list.id, { split: !list.config.split }))
                }
                disabled={!tracked}
              >
                <span className={`switch${list.config.split ? " on" : ""}`} />
                <span>Split printings into rows</span>
                <em>{num(stats.slots)}</em>
              </button>
            </div>

            {supportsCameos(list.kind) ? (
              <div className="config-group">
                <h4>Cameo cards</h4>
                <p className="config-note">
                  {list.kind === "trainer"
                    ? "Cards where a character stands in the art while another card is the subject. On by default."
                    : "Cards where this Pokémon stands in the art while another card is the subject. On by default."}
                </p>
                <button
                  type="button"
                  className={`toggle-row${list.config.cameo ? " on" : ""}`}
                  onClick={() =>
                    tracked &&
                    updateStore((state) =>
                      patchListConfig(state, list.id, { cameo: !list.config.cameo }),
                    )
                  }
                  disabled={!tracked || (cameoCount === 0 && !list.config.cameo)}
                >
                  <span className={`switch${list.config.cameo ? " on" : ""}`} />
                  <span>Include cameo cards</span>
                  <em>{num(cameoCount)}</em>
                </button>
              </div>
            ) : null}

            <div className="config-group">
              <h4>{list.kind === "custom" ? "This custom set" : "This list"}</h4>
              <p className="config-note">
                {list.kind === "custom"
                  ? "A custom set holds any cards you pick, from any set. Drag cards in the binder to set your own order."
                  : list.kind === "set"
                    ? "Every card in the set, with its standard printings."
                    : "Every matching card across the whole catalog."}
              </p>
              {tracked ? (
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    updateStore((state) => ({
                      ...state,
                      lists: state.lists.filter((entry) => entry.id !== list.id),
                    }));
                    navigate(back);
                  }}
                >
                  <Icon name="trash" size={15} /> Stop following
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <div className="toolbar sticky">
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: counts.all },
            { value: "missing", label: "Missing", count: counts.missing },
            { value: "owned", label: "Complete", count: counts.owned },
            { value: "wanted", label: "Wanted", count: counts.wanted },
            { value: "dupes", label: "Dupes", count: counts.dupes },
          ]}
        />
        <div className="toolbar-top">
          <SearchField value={query} onChange={setQuery} placeholder="Search this list" />
          <div className="view-toggle">
            <button
              type="button"
              className={list.config.layout === "grid" ? "active" : ""}
              onClick={() => tracked && updateStore((state) => patchListConfig(state, list.id, { layout: "grid" }))}
              aria-label="Binder view"
              title="Binder view"
            >
              <Icon name="grid" size={16} />
            </button>
            <button
              type="button"
              className={list.config.layout === "list" ? "active" : ""}
              onClick={() => tracked && updateStore((state) => patchListConfig(state, list.id, { layout: "list" }))}
              aria-label="Checklist view"
              title="Checklist view"
            >
              <Icon name="list" size={16} />
            </button>
          </div>
        </div>
      </div>

      {!visible.length ? (
        <Empty icon={filter === "all" ? "search" : "check"} title={entries.length ? "Nothing here" : "This list is empty"}>
          {entries.length
            ? "No cards match this filter. Try All, or another search."
            : list.kind === "custom"
              ? "Add cards to start this custom set."
              : cameoCount && !list.config.cameo
                ? `This list has ${num(cameoCount)} cameo ${cameoCount === 1 ? "card" : "cards"}. Turn on cameo cards in the list settings to see them.`
                : "No cards were found for this list."}
        </Empty>
      ) : list.config.layout === "grid" ? (
        <>
          {list.kind === "custom" && tracked && entries.length >= 2 ? (
            <p className="binder-hint">
              <Icon name="grip" size={14} />
              {!uniqueEntries ? (
                <span>Turn off split printings in the settings to drag cards in the binder.</span>
              ) : canDragBinder ? (
                <span>
                  Drag cards in the binder to move them.{" "}
                  <span className="binder-hint-touch">On touch, press and hold a card first. </span>
                  <span className="binder-hint-keyboard">With a keyboard, hold Alt and press an arrow key. </span>
                  Your order saves as My order.
                  {pageCount > 1 ? " Hold a card over Back or Next to turn the page." : ""}
                </span>
              ) : (
                <span>Show at least two cards to drag them in the binder.</span>
              )}
            </p>
          ) : null}
          {pageCount > 1 ? (
            <div className="binder-nav">
              <button
                type="button"
                className="btn small"
                data-binder-turn="prev"
                onClick={() => setPageNo(pageIndex - 1)}
                disabled={pageIndex === 0}
              >
                Back
              </button>
              <label className="binder-jump">
                <span>Page</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={pageCount}
                  value={pageIndex + 1}
                  aria-label="Go to page"
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    if (!Number.isFinite(next)) return;
                    setPageNo(Math.min(Math.max(1, Math.round(next)), pageCount) - 1);
                  }}
                />
                <span>of {num(pageCount)}</span>
              </label>
              <button
                type="button"
                className="btn small"
                data-binder-turn="next"
                onClick={() => setPageNo(pageIndex + 1)}
                disabled={pageIndex >= pageCount - 1}
              >
                Next
              </button>
            </div>
          ) : null}
          <div className="binder-pages">
            {pages[pageIndex] ? (
              <section className="binder-page" key={pageIndex}>
                <div className="pocket-grid">
                  {pages[pageIndex].map((entry) => {
                    const { price, sold } = entryPrice(entry, prices, soldPrices);
                    return (
                      <Pocket
                        key={entry.renderKey}
                        entry={entry}
                        store={store}
                        price={price}
                        sold={sold}
                        url={linkOf(entry)}
                        binderKey={canDragBinder ? entry.card.key : undefined}
                        draggable={canDragBinder}
                        dragging={dragKey === entry.card.key}
                        drop={drop && drop.key === entry.card.key ? (drop.after ? "after" : "before") : null}
                        onDragStart={canDragBinder ? (event) => startDrag(event, entry.card.key) : undefined}
                        onKeyDown={canDragBinder ? (event) => handlePocketKeyDown(entry.card.key, event) : undefined}
                        onOpen={() => {
                          if (!allowClick()) return;
                          setOpenKey(entry.renderKey);
                        }}
                      />
                    );
                  })}
                  {Array.from({ length: PAGE_SIZE - pages[pageIndex].length }, (_, index) => (
                    <div className="pocket-empty" key={`empty-${index}`} aria-hidden="true" />
                  ))}
                </div>
                <footer className="binder-page-foot">
                  <span>
                    Page {pageIndex + 1} of {num(pageCount)}
                  </span>
                  <span>
                    {pages[pageIndex].filter((entry) => isOwnedAny(entry, store)).length} / {PAGE_SIZE} owned
                  </span>
                </footer>
              </section>
            ) : null}
          </div>
        </>
      ) : (
        <>
          <div className="checklist">
            {visible.slice(0, limit).map((entry) => {
              const { price, sold } = entryPrice(entry, prices, soldPrices);
              return (
                <CardRow
                  key={entry.renderKey}
                  entry={entry}
                  store={store}
                  onOpen={() => setOpenKey(entry.renderKey)}
                  price={price}
                  sold={sold}
                  url={linkOf(entry)}
                  onToggleVariant={(variant) => toggleVariant(entry.card.key, variant)}
                  onToggleWant={(variants, wanted) => {
                    const current = store.wants[entry.card.key] ?? [];
                    for (const variant of variants) {
                      const isWanted = current.includes(variant);
                      if (isWanted !== wanted) actions.toggleWant(entry.card.key, variant);
                    }
                  }}
                />
              );
            })}
          </div>
          {visible.length > limit ? (
            <div className="load-more">
              <button type="button" className="btn" onClick={() => setLimit((value) => value + 150)}>
                Show 150 more ({num(visible.length - limit)} left)
              </button>
            </div>
          ) : null}
        </>
      )}

      <span className="sr-only" role="status" aria-live="polite">
        {status}
      </span>

      <CardSheet
        entry={open}
        store={store}
        actions={actions}
        prices={prices}
        soldPrices={soldPrices}
        url={open ? linkOf(open) : null}
        onClose={() => setOpenKey(null)}
        onRemove={tracked ? removeEntry : undefined}
        removeLabel={list.kind === "custom" ? "Remove from this custom set" : "Hide from this master set"}
      />

      {publishing && account.user ? (
        <PublishModal
          list={list}
          account={account}
          onClose={() => setPublishing(false)}
          onPublished={() => {
            setPublishing(false);
            shelves.reload();
            setNotice("Sent to Community. Other people can see it after the site owner approves it.");
          }}
        />
      ) : null}

      {picking ? (
        <CardPicker
          catalog={catalog}
          selected={list.keys ?? []}
          onToggle={(key) => {
            const keys = list.keys ?? [];
            const next = keys.includes(key) ? keys.filter((entry) => entry !== key) : [...keys, key];
            updateStore((state) => patchList(state, list.id, { keys: next }));
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </div>
  );
}
