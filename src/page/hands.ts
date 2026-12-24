/** Follows a finger or a mouse from where it goes down until it lets go. begin returns what to do on every move; it gets null at the end.
 *  slack: how far a finger goes sideways before it counts, so that the page can still be scrolled from here. */
export function drag(on: HTMLElement, begin: (down: PointerEvent) => ((move: PointerEvent | null) => void) | null, slack = 0): void {
  on.addEventListener("pointerdown", (down) => {
    if (down.button) return;
    const go = begin(down);
    if (!go) return;
    let going = !slack || down.pointerType === "mouse";
    on.setPointerCapture(down.pointerId);
    const page = document.documentElement.classList; page.add("held"); // a pull that leaves the knob must not mark text
    const off = new AbortController(), end = () => { off.abort(); page.remove("held"); go(null); };
    on.addEventListener("pointermove", (e) => { going ||= Math.abs(e.clientX - down.clientX) > slack; if (going) go(e); }, off);
    on.addEventListener("pointerup", end, off);
    on.addEventListener("pointercancel", end, off);
  });
}

/** A line with a knob under a thumb. It follows a tap and a sideways pull, and lets the page scroll when the thumb goes up or down. knob: where the knob is. */
export function sideways(on: HTMLElement, knob: () => number, set: (x: number) => void): void {
  on.addEventListener("pointerdown", (down) => {
    if (down.button) return;
    const off = new AbortController(), near = down.clientX - knob(), grip = Math.abs(near) < 26 ? near : 0;
    let going = down.pointerType === "mouse"; if (going) set(down.clientX - grip);
    addEventListener("pointermove", (e) => {
      const x = Math.abs(e.clientX - down.clientX), y = Math.abs(e.clientY - down.clientY);
      if (!going && x > 6 && x > y) { going = true; on.setPointerCapture(e.pointerId); }
      if (going) set(e.clientX - grip);
    }, off);
    addEventListener("pointerup", (e) => { off.abort(); if (!going && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 6) set(e.clientX); }, off);
    addEventListener("pointercancel", () => off.abort(), off);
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
