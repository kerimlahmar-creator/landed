// What is in each layer, in dollars. docs/SPEC.md, 2.2, "Fixed splits".
import data from "../../data/costs.json" with { type: "json" };
import { PORT_FEES } from "../model/tariff.ts";
import { usd, type BoxId } from "./boxes.ts";
import type { Money } from "./money.ts";
import { countryName, percent } from "./words.ts";

export type Row = [name: string, dollars: number];

/** The parts of a layer in dollars. They add up to the layer. */
export function inside(id: BoxId, { answer: { after, rate }, settings }: Money): { rows: Row[]; note?: string } {
  const { materials, running, brand_costs, store_costs } = data.detail;
  const split = (names: Record<string, string>, shares: Record<string, number>, dollars: number): Row[] => Object.entries(names).map(([k, name]) => [name, shares[k]! * dollars]);
  const { country } = settings.after;
  switch (id) {
    case "materials":
      return { rows: split({ upper: "Upper, lining and tongue", midsole: "Foam midsole", laces: "Laces and trim", outsole: "Rubber sole", box: "Box and labels", glue: "Glue", insole: "Insole" }, materials, after.materials) };
    case "workers": {
      const hour = data.countries[country].hour;
      return { rows: [], note: `What their work costs the factory, with social insurance and bonuses. So they get less than this. An hour costs $${hour.toFixed(2)} in ${countryName(country)}, which makes it about ${Math.round((after.workers / hour) * 60)} minutes of work.` };
    }
    case "factory":
      return { rows: [...split({ workshop: "Machines, power, building", office: "Office and development" }, running, after.running), ["Profit before tax", after.factory_profit]] };
    case "shipping":
      return { rows: [], note: `Sea freight and insurance for one pair from ${countryName(country)}, in 2024.` };
    case "tariff": {
      const { base_percent, base_cents, extras } = rate.after;
      const part = (p: number) => (after.factory_price * p) / 100;
      const base = `Base rate, ${percent(base_percent)}${base_cents ? ` and ${base_cents}¢ a pair` : ""}`;
      return {
        rows: [[base, part(base_percent) + base_cents / 100], ...extras.filter((x) => x.percent > 0).map((x): Row => [`${x.name[0]!.toUpperCase()}${x.name.slice(1).replace(/ \((IEEPA|Section 301)\)/, "")}, ${percent(x.percent)}`, part(x.percent)]), ["Port fees", after.factory_price * PORT_FEES]],
        note: `Taken on the factory’s price, ${usd(Math.round(after.factory_price * 100))}, and not on the price in the store.${extras.some((x) => /forced labor/i.test(x.name)) ? " The forced labor duty is on nearly all goods from 60 economies that don’t ban imports made with forced labor, or don’t enforce the ban. It says nothing about who made this shoe." : ""}`,
      };
    }
    case "brand":
      return { rows: [...split({ marketing: "Marketing", warehouses: "Warehouses", design: "Design", other: "Staff, offices, the rest" }, brand_costs, after.brand_costs), ["Income tax", after.brand_tax], ["Profit", after.brand_profit]] };
    case "store":
      return { rows: [...split({ staff: "Staff", rent: "Rent", other: "The rest" }, store_costs, after.store_costs), ["Profit before tax", after.store_profit]], note: "If the brand sells you the pair itself, it keeps this part too, and pays for its own shop." };
    case "discount":
      return { rows: [], note: "The average pair sells for this much less than its tag. Nobody gets this money." };
  }
}
