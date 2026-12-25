// The results of the three tests as pictures: drawn once, when the page is built, from the files that the tests wrote.
// Every amount is also there as text, so nothing here needs a mouse, a script or an eye.
import customs from "../../tests/results/customs.json" with { type: "json" };
import companies from "../../tests/results/companies.json" with { type: "json" };
import prices from "../../tests/results/prices.json" with { type: "json" };
import after from "../../tests/results/prices-after.json" with { type: "json" };
import { NAMES } from "../../check/names.ts";

const pc = (part: number) => `${+(part * 100).toFixed(2)}%`;
const safe = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;").replace(/'/g, "’");

/** Test 1: one test tube for each year, filled as high as the share of rates that were within half a point. */
export function tubes(): string {
  const last = customs.by_year.length - 1;
  const years = customs.by_year.map(({ year, quiet: { close } }, i) => `<li><b>${Math.round(close * 100)}</b><div class="well"><i class="vial"><u class="stand ink" style="height:${pc(close)}"></u></i>${i === last ? '<p class="line">90%<br>needed</p>' : ""}</div><span><s>${year.slice(0, 2)}</s>${year.slice(2)}</span></li>`);
  return `<figure class="chart rack"><figcaption>How many of the table’s rates are within half a point in steady months, in percent</figcaption><ol>${years.join("")}</ol></figure>`;
}

const usd = (x: number) => (Number.isInteger(x) ? `$${x}` : `$${x.toFixed(2)}`);
type Shoe = (typeof prices.shoes)[number];
const named = (s: Shoe) => { const name = NAMES[s.id]; if (!name) throw new Error(`No name for ${s.id}`); return safe(name); };
/** What its factory got, and what the shop asked. */
const both = (s: Shoe) => `${usd(s.fob)} of ${usd(s.price)}`;
const odd = (s: Shoe) => s.ruling === after.outsider.ruling;

const PRICES = { from: 0.1, to: 0.62, need: [0.2, 0.267] as const, model: 0.7 / 3, near: 0.0172 };
/** Test 2: each shoe is a drop, over the share of the list price that its factory got. Drops that would touch are stacked. */
export function drops(): string {
  const { from, to, need, model, near } = PRICES, at = (share: number) => pc((share - from) / (to - from)), stack: number[][] = [];
  const list = prices.shoes.map((s) => {
    let n = 0; while (stack[n]?.some((x) => s.share - x < near)) n++;
    (stack[n] ??= []).push(s.share);
    return `<li class="drop${odd(s) ? " odd" : ""}" style="--x:${at(s.share)};left:var(--x);--n:${n}" data-tip="${named(s)}: ${both(s)}"></li>`;
  });
  const marks = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6].map((x) => `<li style="left:${at(x)}">${Math.round(x * 100)}%</li>`).join("");
  return `<figure class="chart swarm"><figcaption>What the factory got, as a share of the list price. Each drop is one shoe</figcaption>`
    + `<div class="plot" role="img" aria-label="30 shoes from ${Math.round(prices.all.lowest * 100)}% to ${Math.round(prices.all.highest * 100)}%. The middle is ${(prices.all.middle * 100).toFixed(1)}%, the model says ${(model * 100).toFixed(1)}%." style="--high:${stack.length}"><i class="need" style="left:${at(need[0])};width:${pc((need[1] - need[0]) / (to - from))}"></i><p class="got" style="right:calc(100% - ${at(prices.all.middle)})">Middle <b>${(prices.all.middle * 100).toFixed(1)}%</b></p><p class="says" style="left:${at(model)}">Model <b>${(model * 100).toFixed(1)}%</b></p><ul>${list.join("")}</ul></div><ol class="axis">${marks}</ol>`
    + `<p class="key"><span><i class="box"></i>Needed to pass</span> <span><i class="ring"></i>Adidas, maybe wholesale prices</span></p></figure>`;
}

/** The same shoes in words, the lowest share first. */
export function shoes(): string {
  const doubt = (s: Shoe) => (odd(s) ? ", maybe a wholesale price" : after.doubts.ids.includes(s.id) ? ", a best guess" : "");
  return `<details class="all"><summary>All ${prices.shoes.length} shoes</summary><ul role="list">${prices.shoes.map((s) => `<li><b>${(s.share * 100).toFixed(1)}%</b> <span>${named(s)}, ${both(s)}${doubt(s)}</span></li>`).join("")}</ul></details>`;
}

const BILLS = { from: 0.25, to: 6, need: [2 / 3, 1.5] as const };
/** Test 3: each company is a row. The scale is a logarithm, so that half as much and twice as much are equally far from right. */
export function bills(): string {
  const { from, to, need } = BILLS, at = (x: number) => Math.log(x / from) / Math.log(to / from);
  const rows = companies.companies.filter((c) => c.counted).map(({ company, ratio }) => `<li><span>${safe(company.replace(" World Wide", ""))}</span><div class="lane">${ratio > 0 ? `<u style="left:${pc(Math.min(at(ratio), at(1)))};width:${pc(Math.abs(at(ratio) - at(1)))}"></u><i class="drop" style="left:${pc(at(ratio))}"></i>` : `<u style="left:0;width:${pc(at(1))}"></u><i class="below"></i>`}</div><b>${ratio > 0 ? ratio.toFixed(2) : "0"}</b></li>`).join("");
  const marks = ([[0.5, "½"], [1, "1"], [2, "2"], [4, "4"]] as const).map(([x, name]) => `<li style="left:${pc(at(x))}">${name}</li>`).join("");
  return `<figure class="chart ledger" style="--from:${pc(at(need[0]))};--to:${pc(at(need[1]))};--right:${pc(at(1))}"><figcaption>The model’s tariff bill, divided by what the company says</figcaption><ul role="list">${rows}</ul><ol class="axis">${marks}</ol><p class="key"><span>1 is exactly right</span> <span><i class="box"></i>Close enough. 7 of the 10 had to be</span></p></figure>`;
}
