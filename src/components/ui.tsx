import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { accentColors, cardArtSources, setLogoUrl } from "../lib/catalog";
import { pct } from "../lib/format";
import type { Card, SetInfo } from "../lib/types";

export type IconName =
  | "home"
  | "layers"
  | "ball"
  | "users"
  | "brush"
  | "sparkle"
  | "sliders"
  | "search"
  | "plus"
  | "check"
  | "star"
  | "star-fill"
  | "left"
  | "right"
  | "grip"
  | "x"
  | "download"
  | "upload"
  | "list"
  | "grid"
  | "trash"
  | "external"
  | "cart"
  | "minus"
  | "lock"
  | "menu"
  | "message"
  | "shield"
  | "sync";

const PATHS: Record<IconName, ReactNode> = {
  home: <path d="M3 10.6 12 3l9 7.6V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1z" />,
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 13 9 5 9-5" />
      <path d="m3 17.5 9 5 9-5" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h6m6 0h6" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.4" />
      <path d="M3.5 20c0-3.2 2.5-5.4 5.5-5.4s5.5 2.2 5.5 5.4" />
      <path d="M16 5.2a3.2 3.2 0 0 1 0 6.1" />
      <path d="M17.5 14.9c1.9.5 3.2 2.2 3.2 4.6" />
    </>
  ),
  brush: (
    <>
      <path d="M14.5 4.5 19.5 9.5 8.5 20.5 3.5 20.5 3.5 15.5z" />
      <path d="m12.5 6.5 5 5" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9z" />
      <path d="M18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7h10m4 0h2M4 17h4m4 0h8" />
      <circle cx="16" cy="7" r="2.2" />
      <circle cx="10" cy="17" r="2.2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m4.5 12.5 5 5 10-11" />,
  star: <path d="m12 3.8 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 10l5.9-.8z" />,
  "star-fill": <path d="m12 3.8 2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 10l5.9-.8z" fill="currentColor" />,
  left: <path d="m14.5 5-7 7 7 7" />,
  right: <path d="m9.5 5 7 7-7 7" />,
  grip: (
    <>
      <circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  x: <path d="m6 6 12 12M18 6 6 18" />,
  download: (
    <>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M5 19.5h14" />
    </>
  ),
  upload: (
    <>
      <path d="M12 20V9" />
      <path d="m7.5 13 4.5-4.5 4.5 4.5" />
      <path d="M5 4.5h14" />
    </>
  ),
  list: <path d="M4 7h16M4 12h16M4 17h10" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="1.6" />
      <rect x="13" y="13" width="7" height="7" rx="1.6" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M7 7l1 13h8l1-13" />
      <path d="M10.5 11v5M13.5 11v5" />
    </>
  ),
  external: (
    <>
      <path d="M14 4h6v6" />
      <path d="M20 4 10.5 13.5" />
      <path d="M18 14.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4.5" />
    </>
  ),
  message: (
    <>
      <path d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5 6 15.2A7.5 7.5 0 1 1 20 11.5Z" />
    </>
  ),
  cart: (
    <>
      <path d="M3 4.5h2.2l2.4 10.2h9.8L19.6 7H6.2" />
      <circle cx="9.6" cy="18.6" r="1.4" />
      <circle cx="16.6" cy="18.6" r="1.4" />
    </>
  ),
  minus: <path d="M5 12h14" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10" rx="2" />
      <path d="M8.5 10V7.5a3.5 3.5 0 0 1 7 0V10" />
    </>
  ),
  sync: (
    <>
      <path d="M20 11a8 8 0 0 0-14.6-3.5L4 9" />
      <path d="M4 4v5h5" />
      <path d="M4 13a8 8 0 0 0 14.6 3.5L20 15" />
      <path d="M20 20v-5h-5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 19 6v5.5c0 4.4-2.8 7.7-7 9.5-4.2-1.8-7-5.1-7-9.5V6z" />
      <path d="m8.8 12 2.2 2.2 4.2-4.4" />
    </>
  ),
};

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

export function accentStyle(accent: string): CSSProperties {
  const colors = accentColors(accent);
  return { "--accent": colors.a, "--accent-2": colors.b } as CSSProperties;
}

export function Ring({
  value,
  size = 58,
  stroke = 5,
  label,
  sublabel,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * Math.min(1, Math.max(0, value / 100));
  return (
    <div className="ring" style={{ width: size, height: size, "--ring-size": `${size}px` } as CSSProperties}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} className="ring-track" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="ring-fill"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-text">
        <strong>{label ?? `${value}%`}</strong>
        {sublabel ? <span>{sublabel}</span> : null}
      </div>
    </div>
  );
}

export function Bar({ owned, total, small }: { owned: number; total: number; small?: boolean }) {
  const value = pct(owned, total);
  return (
    <div className={`bar${small ? " bar-sm" : ""}`}>
      <div className="bar-fill" style={{ width: `${value}%` }} />
    </div>
  );
}

export function Chip({
  children,
  tone,
  className,
  as = "span",
  onClick,
}: {
  children: ReactNode;
  tone?: "good" | "warn" | "gold" | "muted" | "accent" | "official";
  className?: string;
  as?: "span" | "button";
  onClick?: () => void;
}) {
  const cls = `chip${tone ? ` chip-${tone}` : ""}${className ? ` ${className}` : ""}`;
  if (as === "button") {
    return (
      <button type="button" className={cls} onClick={onClick}>
        {children}
      </button>
    );
  }
  return <span className={cls}>{children}</span>;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide,
  sheet,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  wide?: boolean;
  sheet?: boolean;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const root = dialogRef.current;
      if (!root) return;
      const items = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      if (!items.length) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      if (event.shiftKey) {
        if (current === first || current === root || !root.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !root.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    document.body.classList.add("modal-open");
    const focusTarget = dialogRef.current?.querySelector<HTMLElement>("[data-autofocus]");
    (focusTarget ?? dialogRef.current)?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("modal-open");
      document.body.style.overflow = previousOverflow;
      // Wait one frame so a click on the backdrop cannot move focus back to the page.
      requestAnimationFrame(() => {
        if (!document.querySelector(".modal") && previousFocus && previousFocus.isConnected) {
          previousFocus.focus({ preventScroll: true });
        }
      });
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`modal${wide ? " modal-wide" : ""}${sheet ? " modal-sheet" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title ?? "Dialog"}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
          <Icon name="x" size={18} />
        </button>
        {title ? (
          <header className="modal-head">
            <h2 dir="auto">{title}</h2>
            {subtitle ? <p dir="auto">{subtitle}</p> : null}
          </header>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon?: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon ? (
        <div className="empty-icon">
          <Icon name={icon} size={22} />
        </div>
      ) : null}
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}

/** The current picture URL for a card, with one retry on a second host after an error. */
export function useCardArt(card: Card, large = false): { src: string | null; onError: () => void } {
  const sources = cardArtSources(card, large);
  const key = sources.join("|");
  const [state, setState] = useState({ key, step: 0, failed: false });
  // A new card starts again from its first picture in the same render.
  if (state.key !== key) setState({ key, step: 0, failed: false });
  const current = state.key === key ? state : { key, step: 0, failed: false };
  const src = current.failed ? null : (sources[current.step] ?? null);
  const onError = () => {
    setState((prev) => {
      const base = prev.key === key ? prev : { key, step: 0, failed: false };
      if (base.step + 1 < sources.length) return { key, step: base.step + 1, failed: false };
      return { key, step: base.step, failed: true };
    });
  };
  return { src, onError };
}

export function CardArt({ card, large }: { card: Card; large?: boolean }) {
  const { src, onError } = useCardArt(card, large);
  return (
    <div className="art">
      {src ? <img src={src} alt={card.name} loading="lazy" decoding="async" onError={onError} /> : null}
      <div className="art-blank">
        <span>{card.number}</span>
        <strong>{card.name}</strong>
      </div>
      {large ? <div className="art-sheen" /> : null}
    </div>
  );
}

export function SetLogo({ set }: { set: SetInfo }) {
  const [failed, setFailed] = useState(false);
  const src = setLogoUrl(set);
  if (failed) return null;
  return (
    <div className="set-logo">
      <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="seg" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={option.value === value}
          className={`seg-item${option.value === value ? " active" : ""}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {typeof option.count === "number" ? <em>{option.count}</em> : null}
        </button>
      ))}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = "Search",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="search">
      <Icon name="search" size={16} />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
        autoComplete="off"
        spellCheck={false}
      />
      {value ? (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search">
          <Icon name="x" size={14} />
        </button>
      ) : null}
    </label>
  );
}
