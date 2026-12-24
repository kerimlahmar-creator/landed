/** Follows a finger or a mouse from where it goes down until it lets go. begin returns what to do on every move; it gets null at the end. */
export function drag(on: HTMLElement, begin: (down: PointerEvent) => ((move: PointerEvent | null) => void) | null): void {
  on.addEventListener("pointerdown", (down) => {
    if (down.button) return;
    const go = begin(down);
    if (!go) return;
    on.setPointerCapture(down.pointerId);
    const off = new AbortController(), end = () => { off.abort(); go(null); };
    on.addEventListener("pointermove", go, off);
    on.addEventListener("pointerup", end, off);
    on.addEventListener("pointercancel", end, off);
  });
}

/** The arrow keys of a slider: calls back with the new value, inside the limits. */
export function keys(on: HTMLElement, [low, high]: readonly [number, number], now: () => number, set: (v: number) => void): void {
  on.addEventListener("keydown", (e) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key], to = { Home: low, End: high }[e.key];
    if (by === undefined && to === undefined) return;
    e.preventDefault();
    set(Math.min(high, Math.max(low, to ?? now() + by!)));
  });
}
