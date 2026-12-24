// The sneaker on top of its price. It turns when dragged and comes apart into the parts that MATERIALS pays for.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import data from "../../data/costs.json";
import type { Part, Shoe3D } from "../shoe/shoe.js";
import type { Stage } from "../shoe/stage.js";
import { shareCents } from "../model/cents.ts";
import { money } from "./boxes.ts";
import type { Place, Room } from "./layout.ts";
import edges from "./photos/apart.json";
import photoApart from "./photos/apart.webp";
import photo from "./photos/whole.webp";
import type { Choice } from "./state.ts";

const HOME = -23; // degrees: the outer side, the toe a little toward you
const NAMES: Part[] = ["laces", "tongue", "upper", "lining", "insole", "midsole", "outsole"]; // from top to bottom
const share = data.detail.materials;
const IN_UPPER: Part[] = ["tongue", "lining"]; // they have no price of their own, and a phone has no room for them
const COSTS = ["laces", "upper", "insole", "midsole", "outsole", "box", "glue"] as const;
const PHOTOS = [
  { src: photo, w: 1200, h: 800, scale: 1200 / 360, alt: "A green knit sneaker with a white midsole and a rubber sole" },
  { src: photoApart, w: 1100, h: 1300, scale: 1060 / 420, alt: "The sneaker taken apart into laces, tongue, upper, lining, insole, midsole and outsole" },
];

interface Props {
  room: Room;
  /** Where things are for any state between whole (0) and apart (1), and right now. */
  placeAt: (apart: number) => Place;
  place: Place;
  apart: number;
  choice: Choice;
  slim: boolean;
  /** What all the materials cost, in dollars and in cents. */
  materials: { dollars: number; cents: number };
  onTurn: (degrees: number) => void;
}

export function ShoeView({ room, placeAt, place, apart, choice, slim, materials, onTurn }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null), lines = useRef<SVGPathElement>(null);
  const names = useRef<Partial<Record<Part | "sum", HTMLLIElement | null>>>({});
  const live = useRef<{ stage: Stage; shoe: Shoe3D } | null>(null);
  const [mode, setMode] = useState<"photo" | "live" | "flat">("photo"); // flat: this browser can't do 3D
  const latest = useRef({ room, placeAt, apart, choice, slim });
  latest.current = { room, placeAt, apart, choice, slim };

  const dress = () => {
    const it = live.current;
    if (!it) return;
    const { room, placeAt, apart, choice } = latest.current;
    it.shoe.set({ upper: choice.upper, builtFor: choice.use, band: choice.band && choice.upper === "plastic" });
    it.shoe.explode(apart);
    it.stage.view.apart = apart;
    it.stage.view.place = (t) => placeAt(t).shoe;
    it.stage.view.yaw = ((HOME + choice.turn) * Math.PI) / 180;
    it.stage.size(room.w, room.h);
    it.stage.draw();
  };
  useLayoutEffect(dress);

  // puts the names beside their parts, without going through React for every frame
  const arrange = useCallback((t: number, spots: { x: number; y: number }[]) => {
    const { room, placeAt, slim } = latest.current;
    const shown = NAMES.filter((id) => !slim || !IN_UPPER.includes(id)), at = shown.map((id) => spots[NAMES.indexOf(id)]!);
    const col = room.w - (slim ? 106 : 160), first = slim ? 18 : 40;
    const last = placeAt(t).top - (slim ? 92 : 118), gap = Math.min(slim ? 38 : 50, (last - first) / (shown.length - 1));
    // keep them in order and apart: push down, then back up from the floor
    const y = at.map((q) => q.y);
    y[0] = Math.max(y[0]!, first);
    for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i]!, y[i - 1]! + gap);
    if (y.at(-1)! > last) {
      y[y.length - 1] = last;
      for (let i = y.length - 2; i >= 0; i--) y[i] = Math.min(y[i]!, y[i + 1]! - gap);
    }
    let d = "";
    shown.forEach((id, i) => {
      const el = names.current[id], on = t > 0.6 + (shown.length - 1 - i) * 0.035;
      if (!el) return;
      el.dataset.on = String(on);
      el.style.transform = `translate(${col}px, ${y[i]!.toFixed(1)}px)`;
      if (on) {
        const q = at[i]!, x1 = col - 8, x0 = Math.min(q.x + 5, x1 - 4), bend = Math.max(x0, x1 - Math.max(12, Math.abs(q.y - y[i]!) * 0.8 + 8));
        d += `M${x0.toFixed(1)} ${q.y.toFixed(1)}L${bend.toFixed(1)} ${q.y.toFixed(1)}L${(x1 - 8).toFixed(1)} ${y[i]!.toFixed(1)}L${x1.toFixed(1)} ${y[i]!.toFixed(1)}`;
      }
    });
    lines.current?.setAttribute("d", d);
    const { sum } = names.current;
    if (sum) {
      sum.dataset.on = String(t > 0.72);
      sum.style.transform = `translate(${col}px, ${(y.at(-1)! + (slim ? 18 : 26)).toFixed(1)}px)`;
    }
  }, []);

  useEffect(() => {
    let gone = false, stage: Stage | undefined;
    (async () => {
      try {
        const [{ makeStage }, { makeShoe }, THREE] = await Promise.all([import("../shoe/stage.js"), import("../shoe/shoe.js"), import("three")]);
        if (gone) return;
        stage = makeStage(canvas.current!, {
          onFrame: (s) => {
            const shoe = live.current?.shoe;
            if (shoe) arrange(s.view.apart, NAMES.map((id) => s.where(id, shoe.edge(id, s.view.yaw))));
          },
        });
        const shoe = await makeShoe(THREE);
        if (gone) return stage.dispose();
        live.current = { stage, shoe };
        dress();
        stage.put(shoe);
        // a phone may take the graphics memory back: from then on the photo does the work
        canvas.current!.addEventListener("webglcontextlost", () => {
          live.current = null;
          setMode("flat");
        });
        setMode("live");
      } catch (e) {
        console.warn("No 3D here, showing photos instead.", (e as Error).message);
        if (!gone) setMode("flat");
      }
    })();
    return () => {
      gone = true;
      stage?.dispose();
      live.current = null;
    };
  }, [arrange]);

  // the photo stands in until the 3D shoe is there, in the same place and size
  const p = PHOTOS[apart > 0.5 ? 1 : 0]!, at = place.shoe, k = at.scale / p.scale;
  const box = { w: p.w * k, h: p.h * k, left: at.x - (p.w * k) / 2, top: at.ground - (at.tall / 2) * Math.cos(at.lean) * at.scale - (p.h * k) / 2 };
  useEffect(() => {
    if (mode !== "live") arrange(apart, NAMES.map((id) => ({ x: box.left + (edges as Record<string, number[]>)[id]![0]! * k, y: box.top + (edges as Record<string, number[]>)[id]![1]! * k })));
  });

  // sideways drags turn the shoe, up and down still scrolls the page
  const drag = useRef<{ x: number; turn: number } | null>(null);
  const wrap = (v: number) => ((((v + 180) % 360) + 360) % 360) - 180;
  const down = (e: PointerEvent<HTMLElement>) => {
    if (e.button) return;
    drag.current = { x: e.clientX, turn: choice.turn };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const pull = (e: PointerEvent) => drag.current && onTurn(wrap(drag.current.turn + (e.clientX - drag.current.x) * 0.45));
  const drop = () => void (drag.current = null);
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -10, ArrowRight: 10 }[e.key];
    if (!by) return;
    e.preventDefault();
    onTurn(wrap(choice.turn + by));
  };

  const { parts } = shareCents(COSTS.map((id) => share[id] * materials.dollars), materials.cents / 100);
  const cost = (id: string) => money(parts[COSTS.indexOf(id as (typeof COSTS)[number])]!);
  const NAME: Record<Part, string> = { laces: "Laces", tongue: "Tongue", upper: { textile: "Knit upper", plastic: "Plastic upper", leather: "Leather upper" }[choice.upper], lining: "Lining", insole: "Insole", midsole: "Foam midsole", outsole: "Rubber sole" };
  return (
    <div className="shoe" data-mode={mode} data-apart={apart > 0.5 || undefined}>
      {mode !== "live" && <img src={p.src} alt={p.alt} style={{ width: box.w, height: box.h, left: box.left, top: box.top }} />}
      <canvas ref={canvas} aria-hidden="true" />
      <div
        className="turn"
        role="slider"
        hidden={mode !== "live"}
        tabIndex={0}
        aria-label="Turn the sneaker"
        aria-valuemin={-180}
        aria-valuemax={180}
        aria-valuenow={Math.round(choice.turn)}
        aria-valuetext={`${Math.round(choice.turn)} degrees`}
        style={{ left: at.x - 165 * at.scale, width: 330 * at.scale, top: Math.max(0, at.ground - at.tall * at.scale * 1.1), height: Math.min(at.ground, at.tall * at.scale * 1.1) + 12 }}
        onPointerDown={down}
        onPointerMove={pull}
        onPointerUp={drop}
        onPointerCancel={drop}
        onKeyDown={keys}
      />
      <svg className="lines" aria-hidden="true">
        <path ref={lines} />
      </svg>
      <ul className="parts" aria-label="What the parts cost" aria-hidden={apart < 0.5}>
        {NAMES.filter((id) => !slim || !IN_UPPER.includes(id)).map((id) => (
          <li key={id} ref={(el) => void (names.current[id] = el)}>
            {NAME[id]}
            {(COSTS as readonly string[]).includes(id) ? <b>{cost(id)}</b> : <small>part of the upper</small>}
          </li>
        ))}
        <li className="sum" ref={(el) => void (names.current.sum = el)}>
          <p>Box, labels <b>{cost("box")}</b></p>
          <p>Glue <b>{cost("glue")}</b></p>
          <p>All of it <b>{money(materials.cents)}</b></p>
        </li>
      </ul>
    </div>
  );
}
