// Everything that the code writes on the page, as plain text, for six settings.
//   node check/text.ts            writes tests/page.txt
// The other tests ask the page's own functions what the page should say, or work it out again. This file has been read,
// line by line, against the rules and the data. So two swapped names or a missing "up to" show up as a difference in it.
// After a change that is meant: write it again, and read what differs before you commit it.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import * as html from "../src/page/html.ts";
import { money } from "../src/page/money.ts";
import { outsideOfAddress, readAddress } from "../src/page/state.ts";

export const FILE = join(import.meta.dirname, "../tests/page.txt");
export const ADDRESSES = [
  "", // as the page opens
  "?price=88&country=CHN&upper=leather&tariff=proposed&factory=47", // an "up to", another country, a factory that loses money
  "?country=CHN&tariff=own&own=2&shopper=100&factory=25", // a tariff that falls
  "?price=150&country=KHM&upper=plastic&band=0&tariff=2025-10&shopper=12", // struck down by the Supreme Court, and no processing fee
  "?price=40&country=IND&use=casual&tariff=own&own=200&shopper=0&factory=0", // cents a pair, and two who lose money
  "?country=XYZ&price=1000&tariff=2024", // what the page can't show, and no rise
];

const plain = (s: string) => s.replace(/<\/(li|dt|p|summary|dl|button|span)>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const each = (s: string, tag: string) => s.split(`</${tag}>`).slice(0, -1).map(plain).filter(Boolean);

function says(address: string): string[] {
  const m = money(readAddress(address)), notes = outsideOfAddress(address, m.base);
  const block = (s: string) => [plain(s.split("</summary>")[0]!), ...each(s.split("</summary>")[1]!.split("</dl>")[0]!, "div").filter(() => s.includes("<dl>")).map((x) => `    ${x}`), ...each(s.split("</summary>")[1]!.replace(/<dl>.*<\/dl>/, ""), "p").map((x) => `    ${x}`)];
  const list: [string, string[]][] = [
    ["Changed", [plain(html.changed(m, notes))]],
    ["First words", [plain(html.first(m))]],
    ["The red knob", [plain(html.pulled(m)), plain(html.rate(m)), html.rail(m).marks.map((k) => `${k.name} ${k.percent}%`).join(", "), `${html.rail(m).low} to ${html.rail(m).high}`]],
    ["Beside the shoe", each(html.list(m), "li")],
    ["Choices", each(html.choices(m).replace(/<div hidden>.*?<\/div>/g, ""), "div")],
    ["In the straight glass", html.blocks(m, html.likely(m)).split("</details>").slice(0, -1).flatMap(block)],
    ["Who pays", [html.asks(m), plain(html.rise(m)), each(html.payers(m), "li").join(", "), plain(html.knob("factory", m)), plain(html.knob("shopper", m)), plain(html.who(m)), html.loss(m), plain(html.more(m))]],
    ["Studies", (["factory", "shopper"] as const).flatMap((of) => [each(html.chips(of, m), "button").join(" "), plain(html.source(of, m))])],
    ["On its way", (Object.keys(html.STOPS) as html.Stop[]).map((stop) => `${stop} ${html.sum(m, stop)}`)],
  ];
  return [`=== ${address || "as the page opens"}`, ...list.flatMap(([name, lines]) => ["", name, ...lines.filter(Boolean).map((x) => `  ${x}`)])];
}
export const text = () => ADDRESSES.map((a) => says(a).join("\n")).join("\n\n\n") + "\n";

if (process.argv[1] === import.meta.filename) { writeFileSync(FILE, text()); console.log(`Wrote ${FILE}. Now read what differs.`); }
