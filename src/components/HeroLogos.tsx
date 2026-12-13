import type { CSSProperties } from "react";
import type { SetInfo } from "../lib/types";

// Depth, rotation and speed of each logo. Position and size live in the CSS,
// because they change when the hero stacks into one column.
const MOTION = [
  { depth: 1.7, rot: -8 },
  { depth: 1.1, rot: 6 },
  { depth: 2, rot: -4 },
  { depth: 0.9, rot: 5 },
  { depth: 1.5, rot: -6 },
  { depth: 1.2, rot: 8 },
  { depth: 0.8, rot: -5 },
  { depth: 1.9, rot: 9 },
];

/**
 * Set logos that float behind the hero text. The hero passes --mx and --my
 * (pointer position from -0.5 to 0.5) so the logos shift with the mouse.
 */
export function HeroLogos({ sets }: { sets: SetInfo[] }) {
  if (!sets.length) return null;
  return (
    <div className="hero-orbs" aria-hidden="true">
      {sets.slice(0, MOTION.length).map((set, index) => {
        return (
          <span
            className="hero-orb"
            key={set.id}
            style={
              {
                "--depth": MOTION[index].depth,
                "--rot": `${MOTION[index].rot}deg`,
                "--dur": `${8 + index * 1.3}s`,
                "--delay": `${index * -1.7}s`,
              } as CSSProperties
            }
          >
            <span className="hero-orb-tilt">
              <img src={`https://images.pokemontcg.io/${set.id}/logo.png`} alt="" decoding="async" />
            </span>
          </span>
        );
      })}
    </div>
  );
}

/**
 * A slow band of set logos for narrow screens, where the floating cluster
 * would sit on top of the text. The row is drawn twice so the loop is seamless.
 */
export function LogoRibbon({ sets }: { sets: SetInfo[] }) {
  if (!sets.length) return null;
  const row = sets.map((set) => (
    <span className="ribbon-logo" key={set.id}>
      <img src={`https://images.pokemontcg.io/${set.id}/logo.png`} alt="" decoding="async" />
    </span>
  ));
  return (
    <div className="logo-ribbon" aria-hidden="true">
      <div className="logo-track">
        <div className="logo-row">{row}</div>
        <div className="logo-row">{row}</div>
      </div>
    </div>
  );
}
