import { Fragment, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { BiWheel } from "./BiWheel";
import { aspectKey, aspectLabel, interAspects, legacyAspectMentions, type AspectReference, type SynastryChart, type WheelAspect } from "./synastryAspects";

export function useAspectLinks({ chartA, chartB, labelA, labelB, references, context }: {
  chartA?: SynastryChart | null;
  chartB?: SynastryChart | null;
  labelA: string;
  labelB: string;
  references?: AspectReference[];
  context: string;
}) {
  const chartId = useId();
  const chartRef = useRef<HTMLElement>(null);
  const [selection, setSelection] = useState<{ context: string; key: string }>();
  const aspects = useMemo(() => chartA?.positions && chartB?.positions ? interAspects(chartA, chartB) : [], [chartA, chartB]);
  const selected = selection?.context === context
    ? aspects.find((aspect) => aspectKey(aspect) === selection.key)
    : undefined;

  function citation(reference: AspectReference, aspect?: WheelAspect) {
    const label = aspectLabel(reference, labelA, labelB);
    if (!aspect) return <span className="text-indigo-200">{label}</span>;
    const key = aspectKey(aspect);
    return (
      <button type="button" aria-controls={chartId} aria-pressed={selected && aspectKey(selected) === key || false}
        className="inline rounded-sm text-left text-indigo-300 underline decoration-indigo-400 underline-offset-2 hover:text-indigo-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-300"
        onClick={() => {
          setSelection({ context, key });
          chartRef.current?.focus({ preventScroll: true });
          chartRef.current?.scrollIntoView({
            block: "start",
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
          });
        }}>
        {label}
      </button>
    );
  }

  function renderText(value: string) {
    const markers = /\[\[aspect:(\d+)\]\]/g;
    const mentions = references
      ? Array.from(value.matchAll(markers), (match) => {
        const reference = references[Number(match[1]) - 1];
        const aspect = reference && aspects.find((item) => aspectKey(item) === aspectKey(reference) && item.orb === reference.orb);
        return { index: match.index, length: match[0].length, content: reference && citation(reference, aspect) };
      })
      : legacyAspectMentions(value, aspects, labelA, labelB).map(({ index, length, aspect }) => ({
        index, length, content: citation(aspect, aspect),
      }));
    if (!mentions.length) return value;
    const parts: ReactNode[] = [];
    let end = 0;
    for (const { index, length, content } of mentions) {
      parts.push(value.slice(end, index), <Fragment key={index}>{content}</Fragment>);
      end = index + length;
    }
    parts.push(value.slice(end));
    return parts;
  }

  const wheel = chartA?.positions && chartB?.positions ? (
    <section ref={chartRef} id={chartId} tabIndex={-1} aria-label="Synastry chart"
      className="scroll-mt-4 rounded-xl bg-gray-800 p-4 shadow-2xl shadow-indigo-900/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-400 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-xl font-semibold">Synastry chart</h2>
        {selected && (
          <button type="button" onClick={() => { setSelection(undefined); chartRef.current?.focus(); }}
            className="text-sm text-indigo-300 underline">Clear highlight</button>
        )}
      </div>
      <p role="status" className={selected ? "mt-2 text-sm text-indigo-200" : "sr-only"}>
        {selected && aspectLabel(selected, labelA, labelB)}
      </p>
      <BiWheel chartA={chartA} chartB={chartB} labelA={labelA} labelB={labelB} aspects={aspects} selected={selected} />
    </section>
  ) : null;

  return { renderText, wheel };
}
