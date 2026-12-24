// What goes into the model and what comes out. docs/SPEC.md, sections 2.1 and 4.

export type Country = "VNM" | "CHN" | "IDN" | "KHM" | "IND";
export type Upper = "textile" | "plastic" | "leather";
export type Use = "sport" | "casual";
/** A day or a proposal from the table, or the visitor's own number of points on top of the base rate. */
export type Tariff = "2024" | "2025-10" | "today" | "proposed" | number;

export interface Shoe {
  country: Country;
  upper: Upper;
  use: Use;
  /** Rubber climbs the side by a quarter inch or more, around at least 60% of the shoe. */
  band: boolean;
  tariff: Tariff;
}

export interface Settings {
  /** List price of the pair before, in dollars. */
  price: number;
  before: Shoe;
  after: Shoe;
  /** How much of the rise in cost the shopper pays, from 0 to 1. */
  shopper_share: number;
  /** How much of the tariff the factory absorbs by cutting its price, from 0 to 0.5. */
  factory_share: number;
}

/** The slices of one pair, in the order of the list. They add up to the list price. */
export const SLICES = [
  "materials", "workers", "running", "factory_profit",
  "freight", "duty", "fees",
  "brand_costs", "brand_tax", "brand_profit",
  "store_costs", "store_profit",
  "discount",
] as const;
export type Slice = (typeof SLICES)[number];

export const SUMS = ["cost", "factory_price", "landed", "wholesale", "paid", "list"] as const;
export type Sum = (typeof SUMS)[number];

export type Pair = Record<Slice | Sum, number>;
export type Bill = Record<"duty" | "making" | "freight" | "total", number>;
export type Pays = Record<"shopper" | "brand" | "store" | "factory", number>;

export interface ExtraDuty { name: string; percent: number }
export interface Rate {
  line: string;
  base_percent: number;
  base_cents: number;
  extras: ExtraDuty[];
  /** The whole duty as a share of customs value. */
  whole: number;
}

/** What changed in dollars, and who pays for it. */
export interface Change {
  bill: Bill;
  pays: Pays;
  /** Who pays if the shopper's share is the lowest that a study found, and if it is everything. */
  pays_low_share: Pays;
  pays_high_share: Pays;
}

/** The main answer: everything worked out with the middle value of each cost number. */
export interface Answer extends Change {
  before: Pair;
  after: Pair;
  /** The same for the tariff alone: from this shoe and country in 2024 to the pair after. */
  since_2024: Change & {
    /** What the shopper would pay if the brand and the store kept their markups in percent. For comparison only. */
    percent_markups: number;
  };
  rate: { before: Rate; after: Rate };
}

export interface Range { low: number; high: number }
type Ranged<T> = { [K in keyof T]: Range };
export interface Ranges { before: Ranged<Pair>; after: Ranged<Pair>; bill: Ranged<Bill>; pays: Ranged<Pays> }
