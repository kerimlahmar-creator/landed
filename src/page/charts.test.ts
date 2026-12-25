// The three pictures of the tests show what the result files say, in the right place, and say it in words too.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { MARKS as BILL } from "../../check/companies.ts";
import { MARKS, MODEL } from "../../check/prices.ts";
import { brandOf, NAMES } from "../../check/names.ts";
import { bills, drops, shoes, tubes } from "./charts.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../tests/results/${name}.json`, import.meta.url), "utf8"));
interface Shoe { id: string; brand: string; style: string; share: number; fob: number; price: number }
const usd = (x: number) => `$${Number.isInteger(x) ? x : x.toFixed(2)}`;
const near = (a: number, b: number, slack: number, what: string) => assert.ok(Math.abs(a - b) <= slack, `${what}: ${a} for ${b}`);

test("ten tubes, each as full as that year's share", () => {
  const { by_year } = read("customs") as { by_year: { year: string; quiet: { close: number } }[] };
  const shown = [...tubes().matchAll(/<li><b>(\d+)<\/b>.*?height:([\d.]+)%.*?<s>(\d\d)<\/s>(\d\d)<\/span><\/li>/g)];
  assert.deepEqual(shown.map(([, n, , a, b]) => [a! + b!, +n!]), by_year.map((y) => [y.year, Math.round(100 * y.quiet.close)]));
  shown.forEach(([, , height], i) => near(+height!, 100 * by_year[i]!.quiet.close, 0.01, by_year[i]!.year));
});

test("every shoe is a drop in its place, none lies on another, and the marks are the ones that were judged", () => {
  const { shoes: list, all } = read("prices") as { shoes: Shoe[]; all: { middle: number; inside: number } }, html = drops();
  const share = (left: number) => 0.1 + (left / 100) * 0.52; // the axis goes from 10% to 62%
  const axis = [...html.matchAll(/<li style="left:([\d.]+)%">(\d+)%<\/li>/g)];
  assert.ok(axis.length >= 5);
  for (const [, left, percent] of axis) near(share(+left!), +percent! / 100, 1e-4, `axis at ${percent}%`);
  const shown = [...html.matchAll(/<li class="drop([^"]*)" style="--x:([\d.]+)%;left:var\(--x\);--n:(\d+)" data-tip="([^"]+)"><\/li>/g)].map(([, kind, left, n, tip]) => ({ odd: /odd/.test(kind!), share: share(+left!), n: +n!, tip: tip! }));
  assert.equal(shown.length, list.length);
  shown.forEach((d, i) => {
    near(d.share, list[i]!.share, 1e-4, d.tip);
    assert.equal(d.tip, `${NAMES[list[i]!.id]}: ${usd(list[i]!.fob)} of ${usd(list[i]!.price)}`);
  });
  shown.forEach((a, i) => shown.slice(i + 1).forEach((b) => assert.ok(a.n !== b.n || Math.abs(a.share - b.share) > 0.017, `${a.tip} lies on ${b.tip}`)));
  assert.equal(shown.filter((d) => d.odd).length, read("prices-after").outsider.shoes);

  const [, from, wide] = html.match(/class="need" style="left:([\d.]+)%;width:([\d.]+)%"/)!;
  near(share(+from!), MARKS.low, 1e-4, "the band begins");
  near(share(+from! + +wide!), MARKS.high, 2e-4, "the band ends");
  assert.equal(shown.filter((d) => d.share >= share(+from!) && d.share <= share(+from! + +wide!)).length, all.inside);
  near(share(+html.match(/class="got" style="right:calc\(100% - ([\d.]+)%\)"/)![1]!), all.middle, 1e-4, "the middle");
  near(share(+html.match(/class="says" style="left:([\d.]+)%"/)![1]!), MODEL, 1e-4, "the model");
  assert.ok(html.includes(`Middle <b>${(100 * all.middle).toFixed(1)}%</b>`) && html.includes(`Model <b>${(100 * MODEL).toFixed(1)}%</b>`));
});

test("every shoe is also there in words, with its share, both prices and what is doubtful about it", () => {
  const { shoes: list } = read("prices") as { shoes: Shoe[] }, { doubts, outsider } = read("prices-after") as { doubts: { ids: string[] }; outsider: { shoes: number } }, html = shoes();
  const rows = [...html.matchAll(/<li><b>([\d.]+)%<\/b> <span>(.+?), (\$[\d.]+) of (\$\d+(?:\.\d\d)?)(, maybe a wholesale price|, a best guess)?<\/span><\/li>/g)];
  assert.equal(rows.length, list.length);
  assert.ok(html.includes(`<summary>All ${list.length} shoes</summary>`));
  rows.forEach(([, share, name, fob, price, doubt], i) => {
    const s = list[i]!;
    assert.deepEqual([share, name, fob, price], [(100 * s.share).toFixed(1), NAMES[s.id], usd(s.fob), usd(s.price)]);
    assert.equal(doubt === ", a best guess", doubts.ids.includes(s.id), name);
  });
  assert.equal(rows.filter((r) => r[5] === ", maybe a wholesale price").length, outsider.shoes);
  // The short name is made of words from the records, and leaves out only numbers and colors.
  const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const s of list) {
    const known = words(`${brandOf(s.brand)} ${s.style}`);
    for (const word of words(NAMES[s.id]!)) assert.ok(known.includes(word), `${NAMES[s.id]}: "${word}" isn't in ${s.brand} ${s.style}`);
  }
  assert.deepEqual(Object.keys(NAMES).sort(), list.map((s) => s.id).sort());
});

test("each company that counts has its ratio, and just the hits lie in the band", () => {
  const { companies, hits, counted } = read("companies") as { companies: { company: string; ratio: number; counted: boolean; hit: boolean }[]; hits: number; counted: number }, html = bills();
  const rows = [...html.matchAll(/<li><span>([^<]+)<\/span><div class="lane">(.*?)<\/div><b>([^<]+)<\/b><\/li>/g)].map(([, name, lane, ratio]) => ({ name: name!, at: lane!.match(/class="drop" style="left:([\d.]+)%"/)?.[1], ratio: ratio! }));
  const list = companies.filter((c) => c.counted);
  assert.equal(rows.length, counted);
  assert.equal(list.length, counted);
  const [, from, to, one] = html.match(/--from:([\d.]+)%;--to:([\d.]+)%;--right:([\d.]+)%/)!.map(Number) as [number, number, number, number];
  near(from + to, 2 * one, 0.02, "two thirds and one and a half are equally far from 1");
  rows.forEach((r, i) => {
    const c = list[i]!;
    assert.ok(c.company.startsWith(r.name), r.name);
    assert.equal(r.ratio, c.ratio > 0 ? c.ratio.toFixed(2) : "0");
    if (r.at === undefined) return assert.equal(c.ratio, 0); // nothing can stand at zero on this scale, so it is an arrow
    assert.equal(+r.at >= from && +r.at <= to, c.hit, r.name);
    assert.equal(+r.at > one, c.ratio > 1, r.name);
  });
  assert.equal(rows.filter((r) => r.at !== undefined && +r.at >= from && +r.at <= to).length, hits);
  assert.ok(html.includes(`${Math.ceil(BILL.hits * counted - 1e-9)} of the ${counted} had to be`));
});
