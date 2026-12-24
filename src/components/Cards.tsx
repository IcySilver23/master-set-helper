import { useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from "react";
import type { CardActions } from "../lib/actions";
import { baseVariants, printingKindOptions, variantLabel } from "../lib/catalog";
import { cx, num, pct, shortDate } from "../lib/format";
import { money, printingPrice, soldPrice, tcgplayerSearch, type SetPrices, type SoldPrices, type SoldPrice } from "../lib/prices";
import type { ResolvedCard, Store } from "../lib/types";
import { CardArt, Chip, Icon, Modal, Ring } from "./ui";

function ownedMap(store: Store, key: string): Record<string, number> {
  return store.collection[key] ?? {};
}

/** A date-only string such as "2026-09-26", as a local calendar day (no UTC shift). */
function parseDay(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2026-09-26" as "Sep 2026", for the short sold-price source tag. */
function monthYear(iso: string): string {
  const date = parseDay(iso);
  if (!date) return iso;
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

/** "2026-09-26" as "Sep 26, 2026", for the sold-price tooltip. */
function saleDay(iso: string): string {
  const date = parseDay(iso);
  if (!date) return iso;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}



export function VariantChips({
  entry,
  store,
  onToggle,
}: {
  entry: ResolvedCard;
  store: Store;
  onToggle: (variant: string) => void;
}) {
  const own = ownedMap(store, entry.card.key);
  const wants = store.wants[entry.card.key] ?? [];
  return (
    <div className="vchips">
      {entry.variants.map((variant) => (
        <button
          key={variant}
          type="button"
          className={cx("vchip", (own[variant] ?? 0) > 0 && "on", wants.includes(variant) && (own[variant] ?? 0) === 0 && "wanted")}
          onClick={(event) => {
            event.stopPropagation();
            onToggle(variant);
          }}
          title={`${(own[variant] ?? 0) > 0 ? "Owned" : "Not owned"} · ${variantLabel(variant)}`}
        >
          <i className="vdot" />
          {variantLabel(variant)}
          {(own[variant] ?? 0) > 1 ? <em>×{own[variant]}</em> : null}
        </button>
      ))}
    </div>
  );
}

export function CardRow({
  entry,
  store,
  onOpen,
  onToggleVariant,
  onToggleWant,
  price,
  sold = null,
  url,
}: {
  entry: ResolvedCard;
  store: Store;
  onOpen: () => void;
  onToggleVariant: (variant: string) => void;
  onToggleWant: (variants: string[], wanted: boolean) => void;
  price?: number | null;
  sold?: SoldPrice | null;
  url?: string;
}) {
  const own = ownedMap(store, entry.card.key);
  const wants = store.wants[entry.card.key] ?? [];
  const ownedAny = entry.variants.some((variant) => (own[variant] ?? 0) > 0);
  const missing = entry.variants.filter((variant) => (own[variant] ?? 0) === 0);
  const wantedAll = missing.length > 0 && missing.every((variant) => wants.includes(variant));

  return (
    <div className={cx("row", ownedAny && "row-owned")}>
      <button type="button" className="row-open" onClick={onOpen}>
        <div className="thumb">
          <CardArt card={entry.card} />
        </div>
        <div className="row-main">
          <div className="row-title">
            <span className="row-num">{entry.card.number}</span>
            <span className="row-name">{entry.card.name}</span>
            {entry.isSecret ? <span className="row-secret">Secret</span> : null}
            {entry.cameo ? <span className="row-cameo row-cameo-compact">Cameo</span> : null}
          </div>
          <div className="row-sub">
            <span>{entry.card.rarity || "Unlisted"}</span>
            <span className="dot-sep" />
            <span>{entry.card.supertype === "T" ? "Trainer" : entry.card.supertype === "E" ? "Energy" : entry.card.types[0] ?? "Colorless"}</span>
            <span className="dot-sep" />
            <span className="row-set">{entry.set.name}</span>
            {typeof price === "number" ? (
              <>
                <span className="dot-sep" />
                <span className="row-cost">
                  <span
                    className="row-price"
                    title={
                      entry.split
                        ? `Market price of the ${variantLabel(entry.variants[0])} printing`
                        : "Market price of the cheapest printing"
                    }
                  >
                    {entry.split ? money(price) : `from ${money(price)}`}
                  </span>
                  {entry.cameo ? <span className="row-cameo">Cameo</span> : null}
                </span>
              </>
            ) : sold ? (
              <>
                <span className="dot-sep" />
                <span className="row-cost">
                  <span
                    className="row-price"
                    title={`${sold.source} sold ${saleDay(sold.sold)}${sold.note ? ` — ${sold.note}` : ""}`}
                  >
                    {money(sold.price)}{" "}
                    <span className="printing-source">
                      {sold.source} sold {monthYear(sold.sold)}
                    </span>
                  </span>
                  {entry.cameo ? <span className="row-cameo">Cameo</span> : null}
                </span>
              </>
            ) : entry.cameo ? (
              <>
                <span className="dot-sep" />
                <span className="row-cameo">Cameo</span>
              </>
            ) : null}
            {entry.split ? (
              <>
                <span className="dot-sep" />
                <span className="row-variant">{variantLabel(entry.variants[0])}</span>
              </>
            ) : null}
          </div>
        </div>
      </button>
      <VariantChips entry={entry} store={store} onToggle={onToggleVariant} />
      <div className="row-end">
        {missing.length ? (
          <button
            type="button"
            className={cx("icon-btn star", wantedAll && "on")}
            onClick={() => onToggleWant(missing, !wantedAll)}
            title={wantedAll ? "Remove from want list" : "Add missing printings to want list"}
          >
            <Icon name={wantedAll ? "star-fill" : "star"} size={16} />
          </button>
        ) : (
          <span className="row-done">
            <Icon name="check" size={15} />
          </span>
        )}
        {url ? (
          <a
            className="row-buy"
            href={url}
            target="_blank"
            rel="noreferrer"
            title={`Buy ${entry.card.name} on TCGplayer`}
          >
            <Icon name="cart" size={15} />
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function Pocket({
  entry,
  store,
  onOpen,
  price,
  sold = null,
  url,
  binderKey,
  draggable = false,
  dragging = false,
  drop = null,
  onDragStart,
  onKeyDown,
}: {
  entry: ResolvedCard;
  store: Store;
  onOpen: () => void;
  price?: number | null;
  sold?: SoldPrice | null;
  url?: string;
  binderKey?: string;
  draggable?: boolean;
  dragging?: boolean;
  drop?: "before" | "after" | null;
  onDragStart?: (event: PointerEvent<HTMLButtonElement>) => void;
  onKeyDown?: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
}) {
  const own = ownedMap(store, entry.card.key);
  const ownedAny = entry.variants.some((variant) => (own[variant] ?? 0) > 0);
  const wanted = entry.variants.some((variant) => (store.wants[entry.card.key] ?? []).includes(variant));
  const printing = entry.split ? entry.variants[0] : null;
  const priceTitle = printing
    ? `Market price of the ${variantLabel(printing)} printing`
    : "Market price of the cheapest printing";
  const soldTitle = sold
    ? `${sold.source} sold ${saleDay(sold.sold)}${sold.note ? ` — ${sold.note}` : ""}`
    : "";

  // Tilt the card a little towards the mouse, and move the glare with it.
  const tilt = (event: PointerEvent<HTMLButtonElement>) => {
    if (dragging || event.pointerType !== "mouse") return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    const style = event.currentTarget.style;
    style.setProperty("--rx", `${((0.5 - y) * 14).toFixed(2)}deg`);
    style.setProperty("--ry", `${((x - 0.5) * 14).toFixed(2)}deg`);
    style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
  };

  const untilt = (event: PointerEvent<HTMLButtonElement>) => {
    const style = event.currentTarget.style;
    style.removeProperty("--rx");
    style.removeProperty("--ry");
    style.removeProperty("--gx");
    style.removeProperty("--gy");
  };

  const baseTitle = entry.cameo
    ? "Cameo card"
    : entry.split
      ? [`${entry.card.number} · ${variantLabel(entry.variants[0])}`, sold ? soldTitle : null]
          .filter(Boolean)
          .join(" · ")
      : null;
  const dragTitle = draggable ? "Drag to move. Hold Alt and press an arrow key to move one place." : null;

  return (
    <div
      className={cx("pocket-slot", dragging && "is-dragging", drop && `drop-${drop}`)}
      data-binder-key={binderKey}
    >
    <button
      type="button"
      className={cx("pocket", !ownedAny && "pocket-missing", draggable && "pocket-draggable")}
      onClick={onOpen}
      onPointerDown={onDragStart}
      onKeyDown={onKeyDown}
      onPointerMove={tilt}
      onPointerLeave={untilt}
      onDragStart={(event) => event.preventDefault()}
      aria-keyshortcuts={draggable ? "Alt+ArrowLeft Alt+ArrowRight Alt+ArrowUp Alt+ArrowDown" : undefined}
      title={[baseTitle, dragTitle].filter(Boolean).join(" · ") || undefined}
    >
      <CardArt card={entry.card} />
      <span className="pocket-glare" aria-hidden="true" />
      {typeof price === "number" || sold || printing || entry.cameo ? (
        <span className="pocket-tags">
          {typeof price === "number" ? (
            <span className="pocket-price" title={priceTitle}>
              {money(price)}
            </span>
          ) : sold ? (
            <span className="pocket-price" title={soldTitle}>
              {money(sold.price)}
              <span className="pocket-source">{sold.source} sold</span>
            </span>
          ) : null}
          {printing ? <span className="pocket-printing">{variantLabel(printing)}</span> : null}
          {entry.cameo ? <span className="pocket-cameo">Cameo</span> : null}
        </span>
      ) : null}
      <div className="pocket-foot">
        <span className="pocket-num">{entry.card.number}</span>
        <span className="pocket-dots">
          {entry.variants.map((variant) => (
            <i key={variant} className={cx("pdot", (own[variant] ?? 0) > 0 && "on")} title={variantLabel(variant)} />
          ))}
        </span>
      </div>
      {wanted ? (
        <span className="pocket-want">
          <Icon name="star-fill" size={12} />
        </span>
      ) : null}
    </button>
      {url ? (
        <a
          className="pocket-buy"
          href={url}
          target="_blank"
          rel="noreferrer"
          title={`Buy ${entry.card.name} on TCGplayer`}
        >
          <Icon name="cart" size={12} />
        </a>
      ) : null}
    </div>
  );
}

function PrintingRow({
  entry,
  store,
  actions,
  variant,
  removable,
  prices,
  soldPrices,
}: {
  entry: ResolvedCard;
  store: Store;
  actions: CardActions;
  variant: string;
  removable: boolean;
  prices: SetPrices | null;
  soldPrices: SoldPrices | null;
}) {
  const qty = store.collection[entry.card.key]?.[variant] ?? 0;
  const wanted = (store.wants[entry.card.key] ?? []).includes(variant);
  return (
    <div className={cx("printing", qty > 0 && "on")}>
      <button
        type="button"
        className={cx("printing-check", qty > 0 && "on")}
        onClick={() => actions.toggleOwned(entry.card.key, variant)}
        aria-label={`Mark ${variantLabel(variant)} owned`}
      >
        {qty > 0 ? <Icon name="check" size={14} /> : null}
      </button>
      <span className="printing-label">
        {variantLabel(variant)}
        {qty > 0 ? <em>{qty > 1 ? `${qty} copies` : "1 copy"}</em> : null}
        {(() => {
          const price = printingPrice(prices, entry.card.key, variant, baseVariants(entry.card, entry.set));
          if (price != null) return <em className="printing-price">{money(price)}</em>;
          const sold = soldPrice(soldPrices, entry.card.key, variant);
          if (!sold) return null;
          const tip = `${sold.source} sold ${saleDay(sold.sold)}${sold.note ? ` — ${sold.note}` : ""}`;
          return (
            <em className="printing-price" title={tip}>
              {money(sold.price)}{" "}
              <span className="printing-source">
                {sold.source} sold {monthYear(sold.sold)}
              </span>
            </em>
          );
        })()}
      </span>
      {qty > 0 ? (
        <div className="stepper">
          <button type="button" onClick={() => actions.setQty(entry.card.key, variant, qty - 1)} aria-label="Fewer copies">
            <Icon name="minus" size={13} />
          </button>
          <span>{qty}</span>
          <button type="button" onClick={() => actions.setQty(entry.card.key, variant, qty + 1)} aria-label="More copies">
            <Icon name="plus" size={13} />
          </button>
        </div>
      ) : (
        <span className="printing-empty">Not owned</span>
      )}
      <button
        type="button"
        className={cx("want-btn", wanted && "on")}
        onClick={() => actions.toggleWant(entry.card.key, variant)}
        title={wanted ? "Remove from want list" : "Add to want list"}
      >
        <Icon name={wanted ? "star-fill" : "star"} size={14} />
        {qty === 0 ? (wanted ? "Wanted" : "Want") : null}
      </button>
      {removable ? (
        <button
          type="button"
          className="printing-remove"
          onClick={() => actions.hidePrinting(entry.card.key, variant)}
          title="Hide this printing"
        >
          <Icon name="x" size={13} />
        </button>
      ) : null}
    </div>
  );
}

export function CardSheet({
  entry,
  store,
  actions,
  onClose,
  onRemove,
  removeLabel,
  prices = null,
  soldPrices = null,
  url,
}: {
  entry: ResolvedCard | null;
  store: Store;
  actions: CardActions;
  onClose: () => void;
  onRemove?: (entry: ResolvedCard) => void;
  removeLabel?: string;
  prices?: SetPrices | null;
  soldPrices?: SoldPrices | null;
  url?: string | null;
}) {
  const [custom, setCustom] = useState("");
  if (!entry) return null;

  const extras = baseVariants(entry.card, entry.set).filter((variant) => !entry.variants.includes(variant));
  const knownKinds = printingKindOptions();
  const own = ownedMap(store, entry.card.key);
  const ownedSlots = entry.variants.filter((variant) => (own[variant] ?? 0) > 0).length;
  const hasOverride = !!store.overrides[entry.card.key];
  const tcgUrl = url ?? tcgplayerSearch(entry.card.name, entry.set.name);

  return (
    <Modal open onClose={onClose} wide sheet>
      <div className="sheet">
        <div className="sheet-visual">
          <div className="sheet-art">
            <CardArt card={entry.card} large />
          </div>
          <div className="sheet-progress">
            <Ring value={pct(ownedSlots, entry.variants.length)} size={46} stroke={4} />
            <div>
              <strong>
                {ownedSlots} of {entry.variants.length} printings
              </strong>
              <span>{entry.set.name} · #{entry.card.number}</span>
            </div>
          </div>
        </div>
        <div className="sheet-info">
          <div className="sheet-tags">
            <Chip tone="accent">{entry.card.rarity || "Unlisted"}</Chip>
            {entry.card.types.map((type) => (
              <Chip key={type}>{type}</Chip>
            ))}
            {entry.card.supertype === "T" ? <Chip>Trainer</Chip> : null}
            {entry.card.subtypes.slice(0, 2).map((sub) => (
              <Chip key={sub}>{sub}</Chip>
            ))}
            {entry.isSecret ? <Chip tone="warn">Secret rare</Chip> : null}
            {entry.cameo ? <Chip tone="gold">Cameo</Chip> : null}
          </div>
          <h2>{entry.card.name}</h2>
          <p className="sheet-set">
            {entry.set.series} · {shortDate(entry.set.released)}
            {entry.card.dex.length ? ` · National Dex ${entry.card.dex.join(", ")}` : ""}
          </p>
          {entry.card.artist ? <p className="sheet-set">Illustrated by {entry.card.artist}</p> : null}

          <h3 className="sheet-label">Printings</h3>
          <div className="printing-list">
            {entry.variants.map((variant) => (
              <PrintingRow
                key={variant}
                entry={entry}
                store={store}
                actions={actions}
                variant={variant}
                removable={!!store.overrides[entry.card.key]?.add?.includes(variant)}
                prices={prices}
                soldPrices={soldPrices}
              />
            ))}
          </div>

          <div className="printing-add">
            {extras.map((variant) => (
              <button key={variant} type="button" onClick={() => actions.addPrinting(entry.card.key, variant)}>
                <Icon name="plus" size={13} />
                {variantLabel(variant)}
              </button>
            ))}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const value = custom.trim();
                if (!value) return;
                const slug = value
                  .toLowerCase()
                  .replace(/[^a-z0-9]+/g, "-")
                  .replace(/^-+|-+$/g, "");
                const match = knownKinds.find(
                  (kind) => kind === slug || variantLabel(kind).toLowerCase() === value.toLowerCase(),
                );
                const kind = match ?? slug;
                if (kind && !entry.variants.includes(kind)) actions.addPrinting(entry.card.key, kind);
                setCustom("");
              }}
            >
              <input
                value={custom}
                onChange={(event) => setCustom(event.target.value)}
                placeholder="Custom printing name"
              />
              <button type="submit" disabled={!custom.trim()}>
                Add
              </button>
            </form>
          </div>
          {hasOverride ? (
            <button type="button" className="link-btn" onClick={() => actions.resetPrintings(entry.card.key)}>
              Reset printings to the standard list
            </button>
          ) : null}

          <label className="note">
            <span>Note</span>
            <textarea
              value={store.notes[entry.card.key] ?? ""}
              onChange={(event) => actions.setNote(entry.card.key, event.target.value)}
              placeholder="Condition, sleeve, where it lives in the binder…"
              rows={2}
            />
          </label>

          <div className="sheet-actions">
            <a className="btn ghost" href={tcgUrl} target="_blank" rel="noreferrer">
              {url ? "Open on TCGplayer" : "Search on TCGplayer"} <Icon name="external" size={14} />
            </a>
            {onRemove ? (
              <button type="button" className="btn danger" onClick={() => onRemove(entry)}>
                {removeLabel ?? "Remove from this master set"}
              </button>
            ) : null}
            <span className="sheet-count">
              {(() => {
                const copies = Object.values(own).reduce((sum, qty) => sum + qty, 0);
                return `${num(copies)} ${copies === 1 ? "copy" : "copies"}`;
              })()}
            </span>
          </div>
        </div>
      </div>
    </Modal>
  );
}
