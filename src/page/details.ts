// What is in each layer, in dollars. docs/SPEC.md, 2.2, "Fixed splits".
import data from "../../data/costs.json" with { type: "json" };
import duties from "../../data/duties.json" with { type: "json" };
import { pickLine, portFees } from "../model/tariff.ts";
import type { Shoe } from "../model/types.ts";
import { usd, type BoxId } from "./boxes.ts";
import type { Money } from "./money.ts";
import { countryName, percent } from "./words.ts";

export type Row = [name: string, dollars: number];

/** Why customs asks for this base rate. It goes by how a shoe is built. */
const why = ({ upper, use, band }: Shoe) =>
  upper === "leather" ? "This base rate is for men’s leather shoes. Women’s and unisex ones pay 10%."
  : upper === "plastic" ? `Most plastic sneakers at this price pay 20%. Only 6% is due if ${band ? "a shoe" : "the shoe"} is more than 90% rubber or plastic on the outside and has no rubber edge up the side.`
  : `To customs, a light and flexible shoe is a sneaker if it could be used for running or fast footwork.${use === "casual" ? " This one couldn’t." : ""}`;
/** What the small fees are called. A country of the poorest owes only the one for the harbor. */
export const feeName = (country: Shoe["country"]) => (duties.no_processing_fee.includes(country) ? "harbor fee" : "port fees");
const big = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`;

/** The parts of a layer in dollars. They add up to the layer. */
export function inside(id: BoxId, { answer: { after, rate }, settings }: Money): { rows: Row[]; note?: string } {
  const { materials, running, brand_costs, store_costs } = data.detail;
  const split = (names: Record<string, string>, shares: Record<string, number>, dollars: number): Row[] => Object.entries(names).map(([k, name]) => [name, shares[k]! * dollars]);
  const { country } = settings.after;
  switch (id) {
    case "materials":
      return { rows: split({ upper: "Upper, lining and tongue", midsole: "Foam midsole", laces: "Laces, eyelets, trim, other", outsole: "Rubber sole", box: "Box and labels", glue: "Glue", insole: "Insole" }, materials, after.materials) };
    case "workers": {
      const hour = data.countries[country].hour;
      return { rows: [], note: `What the people on the production line cost, with social insurance and bonuses, so they get less than this. Supervisors, the office and the makers of the materials aren’t in it. An hour costs $${hour.toFixed(2)} in ${countryName(country)}, on average in Japanese-owned factories of all kinds, so this would pay for about ${Math.round((after.workers / hour) * 60)} minutes.${country === "VNM" ? "" : " This page assumes that a pair costs the same to make in every country. So where an hour costs more, the work must go faster, or something else must be cheaper."}` };
    }
    case "factory":
      return { rows: [...split({ workshop: "Supervisors, machines, power", office: "Office and development" }, running, after.running), ["Profit before tax", after.factory_profit]], note: "At Huali, which makes shoes for big brands, 38% of the first row was pay in 2019." };
    case "shipping":
      return { rows: [], note: `Sea freight and insurance for one pair from ${countryName(country)} in 2024, from US import records for knit sports shoes. Other shoes and years differ, so the gaps between countries are rough.` };
    case "tariff": {
      const { base_percent, base_cents, extras } = rate.after, forced = extras.find((x) => /forced labor/i.test(x.name));
      const part = (p: number) => (after.factory_price * p) / 100;
      const base = `Base rate ${percent(base_percent)}${base_cents ? ` and ${base_cents}¢ a pair` : ""}`;
      return {
        rows: [[base, part(base_percent) + base_cents / 100], ...extras.filter((x) => x.percent > 0).map((x): Row => [`${big(x.name).replace(/ \((IEEPA|Section 301)\)/, "")} ${percent(x.percent)}`, part(x.percent)]), [big(feeName(country)), after.factory_price * portFees(country)]],
        note: `Taken on the factory’s ${usd(Math.round(after.factory_price * 100))}, not on the store’s price. ${why(settings.after)}${pickLine(settings.after, after.factory_price) === rate.after.line ? "" : " The factory’s cut takes this pair to a cheaper group, where customs would ask for a higher rate. This page leaves that out."}${forced ? ` The forced labor duty is on nearly all goods from 60 economies. The US Trade Representative says that they don’t ban imports made with forced labor, or don’t enforce the ban, and not who made this shoe.${forced.percent === 10 ? " Economies with a ban, or that promised one, pay 10% and not 12.5%." : ""}` : ""}`,
      };
    }
    case "brand":
      return { rows: [...split({ marketing: "Marketing", warehouses: "Warehouses", design: "Design", other: "Staff, offices, the rest" }, brand_costs, after.brand_costs), ["Income tax", after.brand_tax], ["Profit", after.brand_profit]] };
    case "store":
      return { rows: [...split({ staff: "Staff", rent: "Rent", other: "The rest" }, store_costs, after.store_costs), ["Profit before tax", after.store_profit]], note: "If the brand sells you the pair itself, it keeps this part too, and pays for its own shop." };
    case "discount":
      return { rows: [], note: "The average pair sells for this much less than its tag, so nobody gets this money. If you pay the full price, the store keeps it." };
  }
}
