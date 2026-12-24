"""Turns an Excel file from USITC DataWeb into tests/imports.csv, for test 1 in docs/SPEC.md.

    python3 -I scripts/read-imports.py DataWeb-Query-Export.xlsx

Where the file comes from: https://dataweb.usitc.gov/trade/search/Import/HTS, as a guest, on December 24, 2026.
Imports for consumption by month, January 2017 to October 2026. Customs value, first unit of quantity (pairs) and
calculated duties. The 54 lines in data/duties.json. Vietnam, China, Indonesia, Cambodia, India, Bangladesh and
Italy, each apart. Rate provision codes apart. "Combine rows onto one sheet" and "Export full data" ticked.
It is a work of the US government, so no copyright applies. Standard library only.
"""
import collections
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
COUNTRY = {"Vietnam": "VNM", "China": "CHN", "Indonesia": "IDN", "Cambodia": "KHM", "India": "IND", "Bangladesh": "BGD", "Italy": "ITA"}
MEASURE = {"First Unit of Quantity": "pairs", "Customs Value": "value", "Calculated Duties": "duty"}


def column(ref):
    n = 0
    for letter in re.match(r"[A-Z]+", ref).group():
        n = n * 26 + ord(letter) - 64
    return n - 1


def rows(book, path, shared):
    """Every row of a sheet as a list of texts, with empty cells filled in."""
    for _, el in ET.iterparse(book.open(path)):
        if el.tag != NS + "row":
            continue
        out = []
        for cell in el.iter(NS + "c"):
            v = cell.find(NS + "v")
            if cell.get("t") == "inlineStr":
                text = "".join(t.text or "" for t in cell.iter(NS + "t"))
            else:
                text = v.text if v is not None and v.text else ""
                if cell.get("t") == "s" and text:
                    text = shared[int(text)]
            i = column(cell.get("r"))
            out += [""] * (i - len(out)) + [text]
        yield out
        el.clear()


def main(file):
    book = zipfile.ZipFile(file)
    shared = []
    for _, el in ET.iterparse(book.open("xl/sharedStrings.xml")) if "xl/sharedStrings.xml" in book.namelist() else ():
        if el.tag == NS + "si":
            shared.append("".join(t.text or "" for t in el.iter(NS + "t")))
            el.clear()

    known = {l["line"] for l in json.loads((ROOT / "data/duties.json").read_text())["lines"]}
    records, flags = {}, collections.Counter()
    for row in rows(book, "xl/worksheets/sheet2.xml", shared):
        if row[0] not in MEASURE:  # a heading or a total
            assert row[0] in ("Data Type", "Total: ", "Total:", ""), row[0]
            continue
        kind, country, year, month, code, line = row[:6]
        line = f"{line[:4]}.{line[4:6]}.{line[6:]}"
        assert line in known, line
        key = (f"{int(float(year))}-{int(float(month)):02d}", line, COUNTRY[country], code[:2])
        record = records.setdefault(key, {"held": 0})
        assert MEASURE[kind] not in record, f"twice: {key} {kind}"
        record[MEASURE[kind]] = float(row[8] or 0)
        if kind == "First Unit of Quantity":
            flag = row[9].strip() if len(row) > 9 else ""
            flags[flag] += 1
            record["held"] = int(flag not in ("", "0", "0.0"))

    out, empty = ["month,line,country,code,pairs,value,duty,held_back"], 0
    for key, r in sorted(records.items()):
        assert {"pairs", "value", "duty"} <= r.keys(), key
        if not (r["pairs"] or r["value"] or r["duty"] or r["held"]):
            empty += 1
            continue
        out.append(",".join([*key, *(f"{r[m]:.0f}" for m in ("pairs", "value", "duty")), str(r["held"])]))
    (ROOT / "tests/imports.csv").write_text("\n".join(out) + "\n")
    months = sorted({k[0] for k in records})
    print(f"{len(records)} records, {empty} of them empty, {len(out) - 1} written. {months[0]} to {months[-1]}, {len(months)} months")
    print("What stands in the column for held-back pairs:", dict(flags.most_common(8)))


if __name__ == "__main__":
    main(sys.argv[1])
