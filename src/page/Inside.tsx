// The plate that opens when a visitor picks a box.
import { shareCents } from "../model/cents.ts";
import { rangeOf } from "../model/model.ts";
import type { Answer, Settings } from "../model/types.ts";
import { BOXES, money, type BoxId } from "./boxes.ts";
import { inside } from "./details.ts";

export function Inside({ id, cents, answer, settings }: { id: BoxId; cents: number; answer: Answer; settings: Settings }) {
  const box = BOXES.find((b) => b.id === id)!;
  const { rows, note } = inside(id, answer, settings);
  const { parts } = shareCents(rows.map(([, dollars]) => dollars), cents / 100);
  const { low, high } = rangeOf(settings, (pair) => box.slices.reduce((sum, slice) => sum + pair[slice], 0));
  const round = (dollars: number) => money(Math.round(dollars * 100));
  return (
    <>
      {rows.length > 0 && (
        <table>
          <tbody>
            {rows.map(([name], i) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{money(parts[i]!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {note && <p>{note}</p>}
      <p className="likely">
        Likely between {round(low)} and {round(high)}
      </p>
    </>
  );
}
