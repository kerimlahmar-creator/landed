// The price as a stack of containers. Every box is as tall as its dollars.
import { Popover } from "@base-ui/react/popover";
import { useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { BOXES, money, type BoxId } from "./boxes.ts";
import { setWord } from "./letters.ts";
import type { Place } from "./layout.ts";

interface Props {
  place: Place;
  /** Height of each box in dollars, gliding, and its amount in cents, settled. */
  dollars: number[];
  cents: number[];
  /** What changed since the pair before, in dollars. */
  changes: number[];
  full: number;
  slim: boolean;
  /** What to show when a box is opened. */
  open: (id: BoxId, cents: number) => ReactNode;
  tariff: { points: number; says: string; onDrag: (y: number) => void; onDrop: () => void; onStep: (by: number) => void };
}

function Word({ word, w, h }: { word: string; w: number; h: number }) {
  const { letters, stem, press } = setWord(word, w, h);
  return (
    <svg className="word" width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      {letters.map((l, i) => (
        <path key={i} d={l.d} strokeWidth={stem} transform={`matrix(1 0 0 ${press} ${l.x} 0)`} />
      ))}
    </svg>
  );
}

const signed = (dollars: number) => `${dollars > 0 ? "+" : "−"}${Math.abs(dollars).toFixed(2)}`;

export function Tower({ place, dollars, cents, changes, full, slim, open, tariff }: Props) {
  const { unit, left, wide, base, sink, lid } = place;
  const stack = useRef<HTMLDivElement>(null);
  const offset = useRef<number | null>(null);

  const start = (e: PointerEvent<HTMLElement>) => {
    if (e.button) return;
    const edge = e.currentTarget.parentElement!.getBoundingClientRect().top;
    offset.current = e.clientY - edge;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLElement>) => {
    if (offset.current === null) return;
    tariff.onDrag(e.clientY - offset.current - stack.current!.getBoundingClientRect().top);
  };
  const stop = () => {
    if (offset.current === null) return;
    offset.current = null;
    tariff.onDrop();
  };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10, Home: -999, End: 999 }[e.key];
    if (!by) return;
    e.preventDefault();
    tariff.onStep(by);
  };

  const marks: number[] = [];
  for (let v = 0; v <= full; v += 10) marks.push(v);
  let y = base;
  const boxes = BOXES.map((box, i) => {
    const height = Math.max(0, dollars[i]!) * unit;
    y -= height;
    return { ...box, height, y, i };
  }).reverse();
  // boxes too thin for letters have their names among the marks
  const thin = boxes.filter((b) => b.height > 0 && b.height < (slim ? 13 : 16)).map((b) => b.y + b.height / 2);

  return (
    <div className="tower" ref={stack} style={{ transform: `translateY(${sink}px)` }}>
      <div className="marks" aria-hidden="true" style={{ width: left }}>
        {marks.map((v) => (
          <i key={v} style={{ top: base - v * unit }}>
            {v % 20 === 0 && !thin.some((at) => Math.abs(at - base + v * unit) < 24) && <span>${v}</span>}
          </i>
        ))}
      </div>
      <div className="lid" style={{ left, width: wide, height: lid + 1, top: boxes[0]!.y - lid }} />
      <ul className="boxes" style={{ left, width: wide }} aria-label="Who gets the money, from the top of the stack to the bottom">
        {boxes.map(({ id, name, word, what, height, y, i }) => {
          const change = Math.round(changes[i]! * 100) / 100;
          const flat = height < (slim ? 13 : 16);
          const pad = Math.min(slim ? 8 : 13, height * 0.17);
          const letters = wide - (slim ? 139 : 192); // the rest is for the amount
          return (
            <li key={id} className="box" data-box={id} data-flat={flat || undefined} data-tall={height > (slim ? 100 : id === "brand" ? 98 : 50) || undefined} style={{ top: y, height, "--i": i, "--h": `${height}px`, "--rail": `${Math.min(slim ? 3 : 5, height * 0.09)}px` } as React.CSSProperties}>
              {!flat && word && <Word word={word} w={letters} h={height - 2 * pad} />}
              {!flat && <span className="sheen" />}
              <p className="plate">
                <span className={word && !flat ? "unseen" : "tag-name"}>{name} </span>
                <b>{money(cents[i]!)}</b>
                {change !== 0 && <em>{signed(change)}</em>}
                <small>{what}</small>
              </p>
              <Popover.Root>
                <Popover.Trigger className="opener" aria-label={`What is in ${name}, ${money(cents[i]!)}`} />
                <Popover.Portal>
                  <Popover.Positioner className="float" side="right" sideOffset={slim ? 6 : 14} collisionPadding={12}>
                    <Popover.Popup className="inside" data-box={id}>
                      <Popover.Title className="inside-top">
                        {name}
                        <b>{money(cents[i]!)}</b>
                      </Popover.Title>
                      {open(id, cents[i]!)}
                    </Popover.Popup>
                  </Popover.Positioner>
                </Popover.Portal>
              </Popover.Root>
              {id === ("tariff" satisfies BoxId) && (
                <button
                  type="button"
                  className="grip"
                  role="slider"
                  aria-label="Tariff on top of the base rate"
                  aria-orientation="vertical"
                  aria-valuemin={0}
                  aria-valuemax={200}
                  aria-valuenow={Math.round(tariff.points)}
                  aria-valuetext={tariff.says}
                  onPointerDown={start}
                  onPointerMove={move}
                  onPointerUp={stop}
                  onPointerCancel={stop}
                  onKeyDown={keys}
                >
                  <svg width="12" height="16" viewBox="0 0 12 16" aria-hidden="true">
                    <path d="M1.5 6 6 1.5 10.5 6M1.5 10 6 14.5 10.5 10" />
                  </svg>
                  Drag
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
