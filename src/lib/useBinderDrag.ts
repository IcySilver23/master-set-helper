import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { moveCardKey } from "./collection";

export interface BinderDrop {
  key: string;
  after: boolean;
}

interface DragState {
  pointerId: number;
  pointerType: string;
  key: string;
  source: HTMLButtonElement;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  offsetX: number;
  offsetY: number;
  active: boolean;
  ghost: HTMLElement | null;
  drop: BinderDrop | null;
  frame: number;
  touchTimer: number;
}

interface TurnTarget {
  dir: number;
  disabled: boolean;
}

const PAGE_TURN_MS = 480;
const EDGE_SCROLL_PX = 70;
const EDGE_SCROLL_STEP = 9;
const TOUCH_HOLD_MS = 260;
const SNAP_DISTANCE_PX = 48;

function sameDrop(a: BinderDrop | null, b: BinderDrop | null): boolean {
  return (a?.key ?? null) === (b?.key ?? null) && (a?.after ?? false) === (b?.after ?? false);
}

function sameOrder(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

/** Find a page-turn button under the pointer. */
function turnTargetAt(x: number, y: number): TurnTarget | null {
  const hit = document.elementFromPoint(x, y) as HTMLElement | null;
  const button = hit?.closest<HTMLElement>("[data-binder-turn]");
  if (!button) return null;
  const dir = button.dataset.binderTurn === "next" ? 1 : -1;
  return { dir, disabled: button instanceof HTMLButtonElement && button.disabled };
}

/** Find the pocket under the pointer, or the nearest pocket close to it. */
function dropTargetAt(x: number, y: number, dragKey: string, endKey: string | null): BinderDrop | null {
  const hit = document.elementFromPoint(x, y) as HTMLElement | null;
  const empty = hit?.closest(".pocket-empty");
  let slot = hit?.closest<HTMLElement>(".pocket-slot[data-binder-key]");
  if (!slot && !empty) {
    // Falls back to the closest pocket so drops in the small gaps still land.
    let best: HTMLElement | null = null;
    let bestDist = Infinity;
    for (const node of Array.from(document.querySelectorAll<HTMLElement>(".pocket-slot[data-binder-key]"))) {
      const box = node.getBoundingClientRect();
      const dx = Math.max(box.left - x, 0, x - box.right);
      const dy = Math.max(box.top - y, 0, y - box.bottom);
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        bestDist = dist;
        best = node;
      }
    }
    if (best && bestDist <= SNAP_DISTANCE_PX) slot = best;
  }

  if (empty && !slot) {
    if (!endKey || endKey === dragKey) return null;
    return { key: endKey, after: true };
  }
  if (!slot) return null;
  const targetKey = slot.dataset.binderKey;
  if (!targetKey || targetKey === dragKey) return null;
  const box = slot.getBoundingClientRect();
  return { key: targetKey, after: x > box.left + box.width / 2 };
}

/**
 * Pick up a binder pocket with the pointer and put it in a new pocket.
 * Mouse and pen drag right away; touch picks the card up after a short hold so
 * a normal swipe still scrolls the page.
 */
export function useBinderDrag({
  enabled,
  orderKeys,
  endKey,
  pageIndex,
  pageCount,
  setPageNo,
  onMove,
}: {
  enabled: boolean;
  /** Every card key in the list, in the order shown on screen. */
  orderKeys: string[];
  /** The last visible card key, for drops on an empty pocket. */
  endKey: string | null;
  pageIndex: number;
  pageCount: number;
  setPageNo: (page: number) => void;
  onMove: (nextKeys: string[], key: string) => void;
}) {
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [drop, setDrop] = useState<BinderDrop | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);
  const suppressCleanupRef = useRef<(() => void) | null>(null);
  const orderKeysRef = useRef(orderKeys);
  orderKeysRef.current = orderKeys;
  const endKeyRef = useRef(endKey);
  endKeyRef.current = endKey;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const callbackRef = useRef({ pageIndex, pageCount, setPageNo, enabled });
  callbackRef.current = { pageIndex, pageCount, setPageNo, enabled };
  const turnRef = useRef({ dir: 0, since: 0 });
  const cleanupRef = useRef<(() => void) | null>(null);

  const finishSuppression = () => {
    suppressCleanupRef.current?.();
  };

  useEffect(() => {
    if (!enabled) cleanupRef.current?.();
  }, [enabled]);

  useEffect(
    () => () => {
      cleanupRef.current?.();
      finishSuppression();
    },
    [],
  );

  /** Block the click that the browser fires after a drag ends. */
  const suppressNextClick = () => {
    finishSuppression();
    suppressClickRef.current = true;
    let timer = 0;
    const release = () => {
      suppressClickRef.current = false;
      window.removeEventListener("pointerdown", release, true);
      window.clearTimeout(timer);
      suppressCleanupRef.current = null;
    };
    timer = window.setTimeout(release, 80);
    // A new press clears the block early, so a fast next tap still works.
    window.addEventListener("pointerdown", release, true);
    suppressCleanupRef.current = release;
  };

  const startDrag = (event: ReactPointerEvent<HTMLButtonElement>, key: string) => {
    if (!callbackRef.current.enabled || dragRef.current) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const source = event.currentTarget;
    const rect = source.getBoundingClientRect();
    const drag: DragState = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      key,
      source,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      active: false,
      ghost: null,
      drop: null,
      frame: 0,
      touchTimer: 0,
    };

    const applyDrop = (next: BinderDrop | null) => {
      if (sameDrop(drag.drop, next)) return;
      drag.drop = next;
      if (dragRef.current === drag) setDrop(next);
    };

    const placeGhost = () => {
      if (!drag.ghost) return;
      const x = drag.lastX - drag.offsetX;
      const y = drag.lastY - drag.offsetY;
      drag.ghost.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(2.5deg) scale(1.04)`;
    };

    const refreshDrop = () => {
      if (!drag.active) return;
      const x = drag.lastX;
      const y = drag.lastY;

      // Hold a dragged card over Back or Next to turn the page.
      const turn = turnTargetAt(x, y);
      if (turn) {
        applyDrop(null);
        if (turn.disabled) {
          turnRef.current = { dir: 0, since: 0 };
          return;
        }
        const now = performance.now();
        if (turnRef.current.dir !== turn.dir) {
          turnRef.current = { dir: turn.dir, since: now };
          return;
        }
        if (now - turnRef.current.since < PAGE_TURN_MS) return;
        turnRef.current = { dir: turn.dir, since: now };
        const target = callbackRef.current.pageIndex + turn.dir;
        if (target >= 0 && target < callbackRef.current.pageCount) {
          callbackRef.current.setPageNo(target);
        }
        return;
      }
      turnRef.current = { dir: 0, since: 0 };
      applyDrop(dropTargetAt(x, y, drag.key, endKeyRef.current));
    };

    const tick = () => {
      if (dragRef.current !== drag || !drag.active) return;
      // Scroll the page when the pointer rests near the top or bottom edge.
      if (drag.lastY < EDGE_SCROLL_PX) window.scrollBy(0, -EDGE_SCROLL_STEP);
      else if (drag.lastY > window.innerHeight - EDGE_SCROLL_PX) window.scrollBy(0, EDGE_SCROLL_STEP);
      placeGhost();
      refreshDrop();
      if (dragRef.current === drag) drag.frame = requestAnimationFrame(tick);
    };

    const beginDrag = () => {
      if (drag.active || dragRef.current !== drag) return;
      const rect = drag.source.getBoundingClientRect();
      drag.offsetX = drag.startX - rect.left;
      drag.offsetY = drag.startY - rect.top;
      const ghost = drag.source.cloneNode(true) as HTMLElement;
      ghost.classList.add("binder-drag-ghost");
      ghost.classList.remove("pocket-draggable");
      ghost.removeAttribute("title");
      ghost.setAttribute("aria-hidden", "true");
      ghost.tabIndex = -1;
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      ghost.style.removeProperty("--rx");
      ghost.style.removeProperty("--ry");
      ghost.style.removeProperty("--gx");
      ghost.style.removeProperty("--gy");
      document.body.appendChild(ghost);
      drag.ghost = ghost;
      drag.active = true;
      document.body.classList.add("binder-dragging");
      try {
        drag.source.setPointerCapture(drag.pointerId);
      } catch {
        /* pointer capture can fail on an older browser */
      }
      setDragKey(drag.key);
      setDrop(null);
      placeGhost();
      refreshDrop();
      drag.frame = requestAnimationFrame(tick);
    };

    const endDrag = (commit: boolean) => {
      if (dragRef.current !== drag) return;
      const wasActive = drag.active;
      const target = drag.drop;
      drag.active = false;
      cleanupRef.current = null;
      dragRef.current = null;
      if (drag.touchTimer) window.clearTimeout(drag.touchTimer);
      if (drag.frame) cancelAnimationFrame(drag.frame);
      drag.ghost?.remove();
      drag.ghost = null;
      document.body.classList.remove("binder-dragging");
      try {
        drag.source.releasePointerCapture(drag.pointerId);
      } catch {
        /* pointer capture may not be set */
      }
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      turnRef.current = { dir: 0, since: 0 };
      setDragKey(null);
      setDrop(null);
      if (!commit || !wasActive) return;

      // The browser fires a click after pointerup; keep it from opening the card.
      suppressNextClick();

      if (!target || target.key === drag.key) return;
      const current = orderKeysRef.current;
      const next = moveCardKey(current, drag.key, target.key, target.after);
      if (sameOrder(current, next)) return;
      onMoveRef.current(next, drag.key);
    };

    function onPointerMove(move: PointerEvent) {
      if (move.pointerId !== drag.pointerId) return;
      drag.lastX = move.clientX;
      drag.lastY = move.clientY;
      if (!drag.active) {
        const dist = Math.hypot(drag.lastX - drag.startX, drag.lastY - drag.startY);
        if (drag.pointerType === "touch") {
          if (dist > 8) endDrag(false);
          return;
        }
        if (dist < 6) return;
        beginDrag();
        return;
      }
      move.preventDefault();
      placeGhost();
      refreshDrop();
    }

    function onPointerUp(up: PointerEvent) {
      if (up.pointerId !== drag.pointerId) return;
      endDrag(true);
    }

    function onPointerCancel(cancel: PointerEvent) {
      if (cancel.pointerId !== drag.pointerId) return;
      endDrag(false);
    }

    function onTouchMove(move: TouchEvent) {
      if (!drag.active) {
        const touch = move.touches[0];
        if (touch && Math.hypot(touch.clientX - drag.startX, touch.clientY - drag.startY) > 8) endDrag(false);
        return;
      }
      if (move.cancelable) move.preventDefault();
      const touch = move.touches[0];
      if (touch) {
        drag.lastX = touch.clientX;
        drag.lastY = touch.clientY;
        placeGhost();
        refreshDrop();
      }
    }

    function onTouchEnd(event: TouchEvent) {
      if (drag.pointerType !== "touch") return;
      if (event.type === "touchcancel") {
        endDrag(false);
        return;
      }
      endDrag(true);
    }

    cleanupRef.current = () => endDrag(false);
    dragRef.current = drag;
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);

    if (event.pointerType === "touch") {
      drag.touchTimer = window.setTimeout(() => {
        drag.touchTimer = 0;
        if (dragRef.current === drag && !drag.active) beginDrag();
      }, TOUCH_HOLD_MS);
    }
  };

  /** True when a click on a pocket may open the card sheet. */
  const allowClick = (): boolean => {
    if (!suppressClickRef.current) return true;
    finishSuppression();
    return false;
  };

  return { dragKey, drop, startDrag, allowClick };
}
