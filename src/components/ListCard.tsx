import { href } from "../lib/router";
import { accentStyle, Bar, Icon, Ring } from "./ui";
import { kindLabel } from "../lib/props";
import { num, pct } from "../lib/format";
import { money } from "../lib/prices";
import type { ListStats, MasterList } from "../lib/types";

export interface ListCost {
  /** Market price of the printings you still need. */
  missing: number;
  /** Missing printings that have a price. */
  priced: number;
  /** Missing printings with no price from the source. */
  unpriced: number;
}

export function ListCard({ list, stats, cost = null }: { list: MasterList; stats: ListStats; cost?: ListCost | null }) {
  const value = pct(stats.ownedSlots, stats.slots);
  return (
    <a className="list-card" href={href.list(list.id)} style={accentStyle(list.config.accent)}>
      <div className="list-card-top">
        <div className="list-card-tags">
          <span className="list-kind">{kindLabel(list.kind)}</span>
          {list.official ? (
            <span className="chip chip-official">
              <Icon name="check" size={10} /> Official
            </span>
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
