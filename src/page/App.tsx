import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { answer } from "../model/model.ts";
import { studies } from "../model/numbers.ts";
import { BOXES, cents, dollars, money } from "./boxes.ts";
import { Pick, Range } from "./Controls.tsx";
import { Inside } from "./Inside.tsx";
import { isSlim, place, type Room } from "./layout.ts";
import { setWord } from "./letters.ts";
import { ShoeView } from "./ShoeView.tsx";
import { BANDS, COUNTRIES, DAYS, LIMITS, readAddress, samePair, toSettings, UPPERS, USES, writeAddress, type Choice } from "./state.ts";
import { Tower } from "./Tower.tsx";
import { swing, useGlide } from "./useGlide.ts";
import { inLaw, losses, otherProposal, percent, whoPays } from "./words.ts";

const TARIFF = BOXES.findIndex((b) => b.id === "tariff");
const sum = (list: number[]) => list.reduce((a, b) => a + Math.max(0, b), 0);
/** The scale stands still for ordinary prices, so that the stack is seen to grow. Only past $123 it makes room. */
const scaleFor = (shown: number) => Math.max(127, shown + 4);

function Name() {
  const { letters, stem, press } = setWord("LANDED", 104, 22);
  return (
    <svg className="name" width="104" height="22" viewBox="0 0 104 22" role="img" aria-label="Landed">
      {letters.map((l, i) => (
        <path key={i} d={l.d} strokeWidth={stem} transform={`matrix(1 0 0 ${press} ${l.x} 0)`} />
      ))}
    </svg>
  );
}

export function App() {
  const [c, setC] = useState(readAddress);
  const [held, setHeld] = useState(false); // the tariff box is being dragged
  const set = (next: Partial<Choice>) => setC((old) => ({ ...old, ...next }));
  useEffect(() => {
    const id = setTimeout(() => writeAddress(c), 200);
    return () => clearTimeout(id);
  }, [c]);

  const scene = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Room | null>(null);
  useLayoutEffect(() => {
    const el = scene.current!;
    const measure = () => setRoom((old) => (old?.w === el.clientWidth && old.h === el.clientHeight ? old : { w: el.clientWidth, h: el.clientHeight }));
    measure();
    const o = new ResizeObserver(measure);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const settings = toSettings(c), result = answer(settings);
  const goal = dollars(result.after), start = dollars(result.before), now = cents(result.after), before = cents(result.before);
  const glide = useGlide([...goal, scaleFor(sum(goal))], { now: held });
  const heights = glide.slice(0, -1), full = glide.at(-1)!;
  const [apart] = useGlide([c.apart ? 1 : 0], { ms: 1500, curve: swing }) as [number];
  const slim = !room || isSlim(room);
  const placeAt = (t: number) => place(room!, sum(heights), full, t);

  // the tariff that puts the top edge of its box at a height of y
  const pull = (y: number) => {
    const edge = (own: number) => {
      const d = dollars(answer(toSettings({ ...c, day: "own", own })).after);
      const p = place(room!, sum(d), scaleFor(sum(d)), apart);
      return p.base - sum(d.slice(0, TARIFF + 1)) * p.unit;
    };
    let low = 0, high = 200;
    for (let i = 0; i < 9; i++) {
      const middle = (low + high) / 2;
      if (edge(middle) > y) low = middle;
      else high = middle;
    }
    setHeld(true);
    set({ day: "own", own: Math.round((low + high) / 2) });
  };
  const { rate } = result;
  const extra = rate.after.extras.reduce((a, x) => a + x.percent, 0);
  const base = 100 * rate.after.whole - extra;
  const step = (by: number) => set({ day: "own", own: Math.min(200, Math.max(0, Math.round(extra) + by)) });
  const list = now.reduce((a, b) => a + b, 0), was = before.reduce((a, b) => a + b, 0);
  const lost = losses(result);

  return (
    <main className="page">
      <header className="intro">
        <Name />
        <h1>Who gets your ${c.price}?</h1>
        <p>
          Every box is as tall as the dollars in it. Open one to see what is inside. All you can touch is the green one: {money(now[0]!)}.
        </p>
      </header>

      <div className="scene" ref={scene} data-slim={slim || undefined}>
        {room && (
          <>
            <Tower
              place={placeAt(apart)}
              dollars={heights}
              cents={now}
              changes={goal.map((x, i) => x - start[i]!)}
              full={full}
              slim={slim}
              open={(id, amount) => <Inside id={id} cents={amount} answer={result} settings={settings} />}
              tariff={{ points: extra, says: `${percent(extra)} on top of ${percent(base)}, ${money(now[TARIFF]!)}`, onDrag: pull, onDrop: () => setHeld(false), onStep: step }}
            />
            <p className="price" style={{ left: placeAt(apart).left, top: placeAt(apart).top - placeAt(apart).lid, opacity: 1 - Math.min(1, apart * 4) }}>
              <b>{money(list)}</b>
              {list !== was ? `${money(was)} in 2024` : "list price"}
            </p>
            <button type="button" className="button" onClick={() => set({ apart: !c.apart })}>
              {c.apart ? "Put it back" : "Take it apart"}
            </button>
            <ShoeView room={room} placeAt={placeAt} place={placeAt(apart)} apart={apart} choice={c} slim={slim} materials={{ dollars: result.after.materials, cents: now[0]! }} onTurn={(turn) => set({ turn })} />
          </>
        )}
      </div>

      <div className="tune">
        <Pick
          title="Tariff"
          kind="tariff"
          items={DAYS}
          value={c.day}
          onChange={(day) => set(day === "own" ? { day, own: Math.round(extra) } : { day })}
          note={
            <div className="note">
              <p className="says" aria-live="polite">
                {whoPays(result, c).map((x, i) => (typeof x === "string" ? x : <b key={i}>{x.b}</b>))} {lost}
              </p>
              <p className="code">
                {rate.after.line}, {inLaw(c)}: {percent(base)}
                {extra > 0 && ` + ${percent(extra)} = ${percent(base + extra)}`} of the factory’s price{c.day === "proposed" && `. ${otherProposal(c)}`}
              </p>
            </div>
          }
        />
        <Pick title="Made in" items={COUNTRIES} value={c.country} onChange={(country) => set({ country })} />
        <div className="pair">
          <Pick title="Upper" items={UPPERS} value={c.upper} onChange={(upper) => set({ upper })} />
          {c.upper === "textile" && <Pick title="Made for" items={USES} value={c.use} onChange={(use) => set({ use })} />}
          {c.upper === "plastic" && <Pick title="Rubber ends" items={BANDS} value={c.band} onChange={(band) => set({ band })} />}
        </div>
        <div className="ranges">
          <Range title="Price in 2024" value={c.price} onChange={(price) => set({ price })} limits={LIMITS.price} show={(v) => `$${v}`} />
          <Range title="Shoppers pay" value={c.shopper} onChange={(shopper) => set({ shopper })} limits={LIMITS.shopper} show={(v) => `${v}% of the rise`} marks={studies.shopper_share.map((x) => x.share * 100)} />
          <Range title="Factory absorbs" value={c.factory} onChange={(factory) => set({ factory })} limits={LIMITS.factory} show={(v) => `${v}% of the tariff`} marks={studies.factory_share.map((x) => x.share * 100)} />
        </div>
        <p className="hint">
          The lines on the last two sliders are what studies of other goods found. I found none for shoes.
          {!samePair(c) && " A plus or a minus on a box is the change from the 2024 knit pair from Vietnam."}
        </p>
      </div>
    </main>
  );
}
