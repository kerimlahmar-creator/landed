"""The cost model of docs/SPEC.md, sections 2 to 4.

Reads a JSON list of settings on standard input, writes a JSON list of answers.
Screen rounding (3.8) is not here: the answers are in full precision.
"""
import json
import sys
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
COSTS = json.loads((DATA / "costs.json").read_text(encoding="utf-8"))
DUTIES = json.loads((DATA / "duties.json").read_text(encoding="utf-8"))

COUNTRIES = COSTS["countries"]
LINES = {entry["line"]: entry for entry in DUTIES["lines"]}
DAYS = DUTIES["settings"]
LIMITS = {name: (values[0], values[-1]) for name, values in COSTS["sliders"].items()}
STUDY_SHARES = [study["share"] for study in COSTS["studies"]["shopper_share"]]
FEE_SHARE = sum(DUTIES["port_fees_percent"].values()) / 100
MID = {n["id"]: n["mid"] for n in COSTS["numbers"]}

SLICES = ("materials", "workers", "running", "factory_profit", "freight", "duty", "fees",
          "brand_costs", "brand_tax", "brand_profit", "store_costs", "store_profit", "discount")

# SPEC 2.3 and 3.8: only the SPEC gives these.
PRIMES = (2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37)
FIRST_MIX, LAST_MIX = 21, 2020
LOW_RANK, HIGH_RANK = 100, 1900


# SPEC 3.1
def line_for(upper, use, band, value):
    # Position in the tuples below: over $12, over $6.50, over $3, up to $3.
    step = 0 if value > 12 else 1 if value > 6.5 else 2 if value > 3 else 3
    if upper == "leather":
        return "6403.99.60"
    if upper == "plastic":
        if not band:
            return "6402.99.31"
        return ("6402.99.90", "6402.99.80", "6402.99.79", "6402.99.69")[step]
    if use == "sport":
        return ("6404.11.90", "6404.11.89", "6404.11.79", "6404.11.59")[step]
    return ("6404.19.90", "6404.19.89", "6404.19.79", "6404.19.59")[step]


# SPEC 3.2, steps 2 and 3
@lru_cache(maxsize=4096)
def extras_on(country, line, tariff):
    """(name, listed percent, way of adding) for every extra duty that counts."""
    if not isinstance(tariff, str):
        return (("own tariff", tariff, "add"),)
    day = DAYS["today" if tariff == "proposed" else tariff]
    found = []
    for extra in DUTIES["extras"]:
        if (extra["country"] != country
                or (extra["lines"] != "all" and line not in extra["lines"])
                or day < extra["first"]
                or (extra["last"] is not None and day > extra["last"])):
            continue
        percent, how = extra["percent"], extra["how"]
        # Loaded on the day it enters (m = d). ISO dates compare as text.
        fitting = [r for r in extra["at_sea"]
                   if day < r["loaded_before"] and day < r["entered_before"]]
        if fitting:
            rule = min(fitting, key=lambda r: r["loaded_before"])
            percent, how = rule["percent"], rule.get("how", how)
        if tariff == "proposed" and extra["name"] == DUTIES["proposed"]["replaces"]:
            percent, how = DUTIES["proposed"]["percent"][country], "add"
        found.append((extra["name"], percent, how))
    return tuple(found)


# SPEC 3.2, steps 4 and 5
def added_extras(country, line, tariff, value):
    """(name, percent really added). value decides only what a raise_to adds."""
    base = LINES[line]["percent"] + LINES[line]["cents"] / value
    return [(name, max(0, percent - base) if how == "raise_to" else percent)
            for name, percent, how in extras_on(country, line, tariff)]


def percent_on(country, line, tariff, cost):
    """Base percent plus extras. Fixed by cost (3.2), so it holds for F too."""
    extra = sum(percent for _, percent in added_extras(country, line, tariff, cost))
    return LINES[line]["percent"] + extra


# SPEC 3.2, step 6
def duty_on(line, percent, value):
    return value * percent / 100 + LINES[line]["cents"] / 100


# SPEC 3.3 and 3.4
def make_and_ship(side, price, factory_share, n):
    country, tariff = side["country"], side["tariff"]
    base = n["fob"] * price
    total = n["materials"] + n["workers"] + n["running"] + n["factory_profit"]
    materials = base * n["materials"] / total
    workers = base * n["workers"] / total
    running = base * n["running"] / total
    profit = base * n["factory_profit"] / total
    if country != "VNM":
        workers = workers * COUNTRIES[country]["hour"] / COUNTRIES["VNM"]["hour"] * n["effort"]
    cost = materials + workers + running + profit

    line = line_for(side["upper"], side["use"], side["band"], cost)
    percent = percent_on(country, line, tariff, cost)
    p = percent / 100 + FEE_SHARE
    p_2024 = percent_on(country, line, "2024", cost) / 100 + FEE_SHARE
    factory_price = cost * (1 + factory_share * p_2024) / (1 + factory_share * p)

    freight = COUNTRIES[country]["freight"] * n["freight"]
    duty = duty_on(line, percent, factory_price)
    fees = factory_price * FEE_SHARE
    return {
        "materials": materials, "workers": workers, "running": running,
        # The cut comes out of the factory's profit (3.3).
        "factory_profit": profit - (cost - factory_price),
        "freight": freight, "duty": duty, "fees": fees,
        "cost": cost, "factory_price": factory_price,
        "landed": factory_price + freight + duty + fees,
    }


# SPEC 3.5 and 3.6
def finish(pair, n):
    """Adds the brand's and the store's profit, once their fixed dollars are in."""
    brand_gets = pair["wholesale"] - pair["landed"]
    pair["brand_tax"] = n["brand_tax"] * max(0, brand_gets - pair["brand_costs"])
    pair["brand_profit"] = brand_gets - pair["brand_costs"] - pair["brand_tax"]
    pair["store_profit"] = pair["paid"] - pair["wholesale"] - pair["store_costs"]


def split_before(made, price, n):
    pair = dict(made)
    pair["wholesale"] = n["wholesale"] * price
    pair["paid"] = price * (1 - n["discount"])
    pair["brand_costs"] = n["brand_costs"] * pair["wholesale"]
    pair["store_costs"] = n["store_costs"] * pair["paid"]
    pair["discount"] = price - pair["paid"]
    pair["list"] = price
    finish(pair, n)
    return pair


def split_after(made, before, share, n):
    pair = dict(made)
    rise = pair["landed"] - before["landed"]
    pair["paid"] = before["paid"] + share * rise
    pair["wholesale"] = before["wholesale"] + rise - (1 - share) * rise / 2
    for kept in ("brand_costs", "store_costs", "discount"):
        pair[kept] = before[kept]
    pair["list"] = before["list"] + share * rise
    finish(pair, n)
    return pair


# SPEC 3.7
def who_pays(before, after, share):
    rise = after["landed"] - before["landed"]
    cut_before = before["cost"] - before["factory_price"]
    cut_after = after["cost"] - after["factory_price"]
    return {"shopper": share * rise,
            "brand": (1 - share) * rise / 2,
            "store": (1 - share) * rise / 2,
            "factory": cut_after - cut_before}


def the_bill(before, after):
    bill = {"duty": (after["duty"] + after["fees"]) - (before["duty"] + before["fees"]),
            "making": after["cost"] - before["cost"],
            "freight": after["freight"] - before["freight"]}
    bill["total"] = bill["duty"] + bill["making"] + bill["freight"]
    return bill


# SPEC 3.7: before may be any pair, so this serves since_2024 too.
def shares_of_studies(before, after):
    return {"pays_low_share": who_pays(before, after, min(STUDY_SHARES)),
            "pays_high_share": who_pays(before, after, max(STUDY_SHARES))}


def since_2024(setting, after, n):
    """From the pair in the middle (the pair after, at 2024's tariff) to the pair after."""
    middle = make_and_ship(dict(setting["after"], tariff="2024"),
                           setting["price"], setting["factory_share"], n)
    return {"bill": the_bill(middle, after),
            "pays": who_pays(middle, after, setting["shopper_share"]),
            **shares_of_studies(middle, after)}


def model(setting, n):
    price = setting["price"]
    share = setting["shopper_share"]
    before = split_before(
        make_and_ship(setting["before"], price, setting["factory_share"], n), price, n)
    made_after = make_and_ship(setting["after"], price, setting["factory_share"], n)
    after = split_after(made_after, before, share, n)
    return {"before": before, "after": after,
            "bill": the_bill(before, after), "pays": who_pays(before, after, share)}


# SPEC 3.8
def halton(i, base):
    f, r = 1, 0
    while i > 0:
        f = f / base
        r = r + f * (i % base)
        i = i // base
    return r


def triangular(u, low, mid, high):
    if u < (mid - low) / (high - low):
        return low + (u * (high - low) * (mid - low)) ** 0.5
    return high - ((1 - u) * (high - low) * (high - mid)) ** 0.5


MIXES = [{n["id"]: triangular(halton(i, prime), n["low"], n["mid"], n["high"])
          for n, prime in zip(COSTS["numbers"], PRIMES)}
         for i in range(FIRST_MIX, LAST_MIX + 1)]


def ranges(setting, main):
    runs = [model(setting, mix) for mix in MIXES]
    result = {}
    for group, numbers in runs[0].items():
        result[group] = {}
        for name in numbers:
            values = sorted(run[group][name] for run in runs)
            # Stretched to the main number: near a value step most mixes can miss it.
            result[group][name] = {"low": min(values[LOW_RANK - 1], main[group][name]),
                                   "high": max(values[HIGH_RANK - 1], main[group][name])}
    return result


# SPEC 2.1
def is_within(value, limits):
    # bool is an int in Python; NaN fails both comparisons.
    return (isinstance(value, (int, float)) and not isinstance(value, bool)
            and limits[0] <= value <= limits[1])


def is_side(side):
    if not isinstance(side, dict):
        return False
    tariff = side.get("tariff")
    if isinstance(tariff, str):
        tariff_ok = tariff in DAYS or tariff == "proposed"
    else:
        tariff_ok = is_within(tariff, LIMITS["own_tariff"])
    return (tariff_ok
            and side.get("country") in tuple(COUNTRIES)
            and side.get("upper") in ("textile", "plastic", "leather")
            and side.get("use") in ("sport", "casual")
            and isinstance(side.get("band"), bool))


def is_setting(setting):
    return (isinstance(setting, dict)
            and all(is_within(setting.get(name), LIMITS[name])
                    for name in ("price", "shopper_share", "factory_share"))
            and is_side(setting.get("before"))
            and is_side(setting.get("after")))


# SPEC 4
def rate(side, pair):
    """pair carries the middle cost, which picks the line."""
    country, tariff, cost = side["country"], side["tariff"], pair["cost"]
    line = line_for(side["upper"], side["use"], side["band"], cost)
    percent = percent_on(country, line, tariff, cost)
    return {
        "line": line,
        "base_percent": LINES[line]["percent"],
        "base_cents": LINES[line]["cents"],
        "extras": [{"name": name, "percent": percent}
                   for name, percent in added_extras(country, line, tariff, cost)],
        "whole": duty_on(line, percent, cost) / cost,
    }


def answer(setting):
    if not is_setting(setting):
        return {"error": True}
    main = model(setting, MID)
    before, after = main["before"], main["after"]
    shown = SLICES + ("cost", "factory_price", "landed", "wholesale", "paid", "list")
    return {
        "before": {name: before[name] for name in shown},
        "after": {name: after[name] for name in shown},
        "bill": main["bill"],
        "pays": main["pays"],
        **shares_of_studies(before, after),
        "since_2024": since_2024(setting, after, MID),
        "rate": {"before": rate(setting["before"], before),
                 "after": rate(setting["after"], after)},
        "ranges": ranges(setting, main),
    }


def main():
    settings = json.load(sys.stdin)
    json.dump([answer(setting) for setting in settings], sys.stdout, allow_nan=False)


if __name__ == "__main__":
    main()
