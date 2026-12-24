/** Keeps a part of the page up to date: at once while it is on the screen, and otherwise when the hand rests. So a drag stays smooth. */
export function lazily(on: Element, show: () => void): () => void {
  let seen = false, late = false, later: ReturnType<typeof setTimeout>;
  const now = () => { clearTimeout(later); late = false; show(); };
  new IntersectionObserver(([e]) => { seen = e!.isIntersecting; if (seen && late) now(); }, { rootMargin: "-90px 0px 0px" }).observe(on);
  return () => { if (seen) { now(); return; } late = true; clearTimeout(later); later = setTimeout(now, 250); };
}
