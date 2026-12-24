import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { Slider } from "@base-ui/react/slider";
import { useId, type ReactNode } from "react";

export function Pick<T extends string | boolean>({ title, note, items, value, onChange, kind }: { title: string; note?: ReactNode; items: { id: T; name: string }[]; value: T; onChange: (v: T) => void; kind?: string }) {
  const id = useId();
  return (
    <section className="pick" data-kind={kind}>
      <h2 id={id}>{title}</h2>
      <RadioGroup className="chips" aria-labelledby={id} value={value} onValueChange={(v) => onChange(v as T)}>
        {items.map((x) => (
          <Radio.Root key={String(x.id)} value={x.id} className="chip" nativeButton render={<button type="button" />}>
            {x.name}
          </Radio.Root>
        ))}
      </RadioGroup>
      {note}
    </section>
  );
}

export function Range({ title, value, onChange, limits, show, marks = [] }: { title: string; value: number; onChange: (v: number) => void; limits: readonly [number, number]; show: (v: number) => string; marks?: number[] }) {
  const [min, max] = limits;
  return (
    <Slider.Root className="range" value={value} onValueChange={(v) => onChange(v as number)} min={min} max={max} largeStep={10} thumbAlignment="edge">
      <div className="range-top">
        <Slider.Label render={<h2 />}>{title}</Slider.Label>
        <Slider.Value>{() => show(value)}</Slider.Value>
      </div>
      <Slider.Control className="control">
        <Slider.Track className="track">
          <Slider.Indicator className="filled" />
          {marks.map((m) => (
            <i key={m} className="found" style={{ "--at": (m - min) / (max - min) } as React.CSSProperties} />
          ))}
          <Slider.Thumb className="thumb" getAriaValueText={() => show(value)} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}
