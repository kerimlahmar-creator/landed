import { useEffect, useRef, useState } from "react";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const soft = (t: number) => 1 - (1 - t) ** 3;
export const swing = (t: number) => t * t * (3 - 2 * t);

/** Numbers that glide to their new values instead of jumping. `now` skips the glide, for dragging. */
export function useGlide(goal: number[], { now = false, ms = 420, curve = soft } = {}): number[] {
  const [shown, setShown] = useState(goal);
  const at = useRef(goal);
  const key = goal.join();
  useEffect(() => {
    if (now || still() || at.current.join() === key) {
      at.current = goal;
      setShown(goal);
      return;
    }
    const from = at.current, start = performance.now();
    let id = requestAnimationFrame(function step(time) {
      const t = Math.min(1, Math.max(0, (time - start) / ms)), k = curve(t);
      at.current = t === 1 ? goal : goal.map((g, i) => (from[i] ?? g) + (g - (from[i] ?? g)) * k);
      setShown(at.current);
      if (t < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [key, now, ms, curve]);
  return now ? goal : shown;
}
