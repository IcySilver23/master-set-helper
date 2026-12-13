import { href } from "../lib/router";
import { accentStyle, Bar, Ring } from "./ui";
import { kindLabel } from "../lib/props";
import { num, pct } from "../lib/format";
import type { ListStats, MasterList } from "../lib/types";

export function ListCard({ list, stats }: { list: MasterList; stats: ListStats }) {
  const value = pct(stats.ownedSlots, stats.slots);
  return (
    <a className="list-card" href={href.list(list.id)} style={accentStyle(list.config.accent)}>
      <div className="list-card-top">
        <span className="list-kind">{kindLabel(list.kind)}</span>
        <Ring value={value} size={52} stroke={4.5} />
      </div>
      <h3>{list.title}</h3>
      <p className="list-card-sub">{list.subtitle ?? `${num(stats.cards)} cards`}</p>
      <Bar owned={stats.ownedSlots} total={stats.slots} />
      <div className="list-card-foot">
        <span>
          {num(stats.ownedSlots)} / {num(stats.slots)} printings
        </span>
        <span>{value}%</span>
      </div>
    </a>
  );
}
