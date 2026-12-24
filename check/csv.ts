/** Reads a table with a heading row. A field may stand in double quotes, with "" for a quote inside it. */
export function parse(text: string): Record<string, string>[] {
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!, row = rows.at(-1)!;
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (text[i + 1] === '"') { row[row.length - 1] += c; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0] !== "");
  return body.map((r, n) => {
    if (r.length !== head!.length) throw new Error(`Row ${n + 2} has ${r.length} fields, and the heading has ${head!.length}`);
    return Object.fromEntries(head!.map((h, i) => [h.trim(), r[i]!.trim()]));
  });
}

/** A number, or null if the field is empty. Anything else is a mistake in the table. */
export function number(field: string | undefined): number | null {
  if (field === undefined || field === "") return null;
  const n = Number(field);
  if (!Number.isFinite(n)) throw new Error(`Not a number: ${field}`);
  return n;
}
