import { href } from "../lib/router";
import { accentStyle, Bar, Chip, Icon, Ring } from "./ui";
import { kindLabel } from "../lib/props";
import { num, pct } from "../lib/format";
import { money, type FinishCost } from "../lib/prices";
import type { ListStats, MasterList } from "../lib/types";

/** A list's cost, with the same shape and sources as one card's cost. */
export type ListCost = FinishCost;

export function ListCard({ list, stats, cost = null }: { list: MasterList; stats: ListStats; cost?: ListCost | null }) {
  const value = pct(stats.ownedSlots, stats.slots);
  return (
    <a className="list-card" href={href.list(list.id)} style={accentStyle(list.config.accent)}>
      <div className="list-card-top">
        <div className="list-card-tags">
          <span className="list-kind">{kindLabel(list.kind)}</span>
          {list.official ? (
            <Chip tone="official">
              <Icon name="check" size={10} /> Official
            </Chip>
          ) : null}
        </div>
        <Ring value={value} size={52} stroke={4.5} />
      </div>
      <h3>{list.title}</h3>
      <p className="list-card-sub">{list.subtitle ?? `${num(stats.cards)} cards`}</p>
      <Bar owned={stats.ownedSlots} total={stats.slots} />
      {cost ? (
        <div className="list-card-cost">
          <span>To finish</span>
          <strong>
            {cost.priced ? money(cost.missing) : "—"}
            {cost.unpriced ? <em>{num(cost.unpriced)} not priced</em> : null}
            {cost.sold ? <em>{num(cost.sold)} recorded sold {cost.sold === 1 ? "price" : "prices"}</em> : null}
          </strong>
        </div>
      ) : null}
      <div className="list-card-foot">
        <span>
          {num(stats.ownedSlots)} / {num(stats.slots)} printings
        </span>
        <span>{value}%</span>
      </div>
    </a>
  );
}
