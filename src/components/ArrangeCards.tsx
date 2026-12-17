import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { moveCardKey, shiftCardKey } from "../lib/collection";
import { cx, num } from "../lib/format";
import type { ResolvedCard } from "../lib/types";
import { CardArt, Icon, Modal } from "./ui";

type DropTarget = { key: string; after: boolean } | null;

/** The tool that sets a custom list order. Changes save on each move. */
export function ArrangeCards({
  open,
  entries,
  keys,
  onClose,
  onReorder,
}: {
  open: boolean;
  entries: ResolvedCard[];
  /** Every card key saved in the list, including any not shown in the list. */
  keys: string[];
  onClose: () => void;
  onReorder: (keys: string[]) => void;
}) {
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [drop, setDrop] = useState<DropTarget>(null);
  const [status, setStatus] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const cleanDragRef = useRef<(() => void) | null>(null);

  // The cards on screen come first. Any hidden or unknown keys stay at the end.
  const order = useMemo(() => {
    const shown = entries.map((entry) => entry.card.key);
    const seen = new Set(shown);
    return [...shown, ...keys.filter((key) => !seen.has(key))];
  }, [entries, keys]);

  useEffect(() => {
    if (open) {
      setStatus("");
      return;
    }
    cleanDragRef.current?.();
    cleanDragRef.current = null;
    setDragKey(null);
    setDrop(null);
  }, [open]);

  useEffect(
    () => () => {
      cleanDragRef.current?.();
      cleanDragRef.current = null;
    },
    [],
  );

  const commit = (next: string[], key: string) => {
    if (next === order) return;
    const entry = entries.find((item) => item.card.key === key);
    const position = next.indexOf(key);
    onReorder(next);
    if (entry && position >= 0) {
      setStatus(
        `${entry.card.name} (${entry.set.name} #${entry.card.number}) moved to position ${Math.min(position + 1, entries.length)} of ${entries.length}.`,
      );
    }
  };

  const close = () => {
    cleanDragRef.current?.();
    cleanDragRef.current = null;
    setDragKey(null);
    setDrop(null);
    onClose();
  };

  const moveBy = (key: string, delta: number) => {
    commit(shiftCardKey(order, key, delta), key);
  };

  const moveToTop = (key: string) => {
    const first = entries[0]?.card.key;
    if (!first) return;
    commit(moveCardKey(order, key, first, false), key);
  };

  const moveToBottom = (key: string) => {
    const last = entries[entries.length - 1]?.card.key;
    if (!last) return;
    commit(moveCardKey(order, key, last, true), key);
  };

  const startDrag = (event: ReactPointerEvent<HTMLElement>, key: string) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    cleanDragRef.current?.();
    const pointerId = event.pointerId;
    const source = event.currentTarget;
    try {
      source.setPointerCapture(pointerId);
    } catch {
      /* pointer capture can fail on an older browser */
    }
    let moved = false;
    let active: DropTarget = null;
    const startX = event.clientX;
    const startY = event.clientY;
    let lastX = startX;
    let lastY = startY;
    let scrollSpeed = 0;
    let frame = 0;

    function updateTarget(x: number, y: number) {
      const box = listRef.current;
      if (!box) return;
      for (const node of Array.from(box.querySelectorAll<HTMLElement>("[data-arrange-key]"))) {
        const other = node.dataset.arrangeKey;
        if (!other || other === key) continue;
        const rect = node.getBoundingClientRect();
        if (y < rect.top || y > rect.bottom) continue;
        if (x < rect.left - 32 || x > rect.right + 32) continue;
        const next = { key: other, after: y > rect.top + rect.height / 2 };
        if (next.key !== active?.key || next.after !== active?.after) {
          active = next;
          setDrop(next);
        }
        return;
      }
      if (active) {
        active = null;
        setDrop(null);
      }
    }

    // Keep scrolling while the pointer waits near the top or bottom edge.
    function pump() {
      frame = 0;
      if (scrollSpeed === 0) return;
      const box = listRef.current;
      if (!box) return;
      const before = box.scrollTop;
      box.scrollTop += scrollSpeed;
      if (box.scrollTop !== before) updateTarget(lastX, lastY);
      frame = requestAnimationFrame(pump);
    }

    function setAutoScroll(speed: number) {
      if (speed === scrollSpeed) return;
      scrollSpeed = speed;
      if (speed === 0) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) {
        frame = requestAnimationFrame(pump);
      }
    }

    function finish() {
      setAutoScroll(0);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      cleanDragRef.current = null;
    }

    function onMove(move: PointerEvent) {
      if (move.pointerId !== pointerId) return;
      if (!moved && Math.hypot(move.clientX - startX, move.clientY - startY) < 4) return;
      moved = true;
      move.preventDefault();
      lastX = move.clientX;
      lastY = move.clientY;
      const box = listRef.current;
      if (box) {
        const bounds = box.getBoundingClientRect();
        if (move.clientY < bounds.top + 46) setAutoScroll(-8);
        else if (move.clientY > bounds.bottom - 46) setAutoScroll(8);
        else setAutoScroll(0);
      }
      updateTarget(lastX, lastY);
    }

    function onUp(end: PointerEvent) {
      if (end.pointerId !== pointerId) return;
      finish();
      setDragKey(null);
      setDrop(null);
      if (!moved || !active || active.key === key) return;
      commit(moveCardKey(order, key, active.key, active.after), key);
    }

    function onCancel(cancel: PointerEvent) {
      if (cancel.pointerId !== pointerId) return;
      finish();
      setDragKey(null);
      setDrop(null);
    }

    cleanDragRef.current = finish;
    window.addEventListener("pointermove", onMove, { passive: false });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    setDragKey(key);
    setDrop(null);
  };

  const cardLabel = (entry: ResolvedCard) =>
    `${entry.card.name} (${entry.set.name} #${entry.card.number})`;

  return (
    <Modal
      open={open}
      onClose={close}
      title="Arrange cards"
      subtitle="Drag a card by its picture, or use the arrows. Your order saves as you go."
    >
      <div className="arrange">
        <div className="arrange-list" ref={listRef}>
          {entries.map((entry, index) => {
            const key = entry.card.key;
            const label = cardLabel(entry);
            const first = index === 0;
            const last = index === entries.length - 1;
            const dropClass = drop && drop.key === key ? (drop.after ? " drop-after" : " drop-before") : "";
            return (
              <div
                key={key}
                className={cx("arrange-item", dragKey === key && "dragging", dropClass)}
                data-arrange-key={key}
                onPointerDown={(event) => {
                  if (event.pointerType !== "mouse") return;
                  if ((event.target as HTMLElement).closest("button")) return;
                  startDrag(event, key);
                }}
              >
                <span className="arrange-pos">{index + 1}</span>
                <div className="arrange-thumb" onPointerDown={(event) => startDrag(event, key)}>
                  <CardArt card={entry.card} />
                  <span className="arrange-grip" aria-hidden="true">
                    <Icon name="grip" size={13} />
                  </span>
                </div>
                <div className="arrange-info">
                  <strong>{entry.card.name}</strong>
                  <span>
                    {entry.set.name} · #{entry.card.number}
                  </span>
                </div>
                <div className="arrange-moves">
                  <button
                    type="button"
                    className="icon-btn arrange-move arrange-move-top"
                    onClick={() => moveToTop(key)}
                    disabled={first}
                    aria-label={`Move ${label} to the top`}
                    title="Move to top"
                  >
                    <Icon name="top" size={17} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn arrange-move arrange-move-up"
                    onClick={() => moveBy(key, -1)}
                    disabled={first}
                    aria-label={`Move ${label} one place earlier`}
                    title="Move earlier"
                  >
                    <Icon name="up" size={17} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn arrange-move arrange-move-down"
                    onClick={() => moveBy(key, 1)}
                    disabled={last}
                    aria-label={`Move ${label} one place later`}
                    title="Move later"
                  >
                    <Icon name="down" size={17} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn arrange-move arrange-move-bottom"
                    onClick={() => moveToBottom(key)}
                    disabled={last}
                    aria-label={`Move ${label} to the bottom`}
                    title="Move to bottom"
                  >
                    <Icon name="bottom" size={17} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="arrange-foot">
          <span className="arrange-count">
            {num(entries.length)} {entries.length === 1 ? "card" : "cards"}
          </span>
          <span className="sr-only" role="status" aria-live="polite">
            {status}
          </span>
          <button type="button" className="btn primary" onClick={close}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
