import { useMemo, useState } from "react";

export type ReleasingPeriod = { sign: string; start: string; end: string; fromFortune: number | null; loosing: boolean; note?: string };
export type ReleasingLot = { sign: string; startSign: string; l1: ReleasingPeriod[]; l2: ReleasingPeriod[]; l3: ReleasingPeriod[] };

export const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

const PEAK = "#c98500", ANGULAR = "#6f7bf0", ORDINARY = "#4b5563";
const ROWS = [["l1", "Chapters"], ["l2", "Sub-periods"], ["l3", "Shorter periods"]] as const;
const ordinal = (n: number) => ({ 1: "1st", 4: "4th", 7: "7th", 10: "10th" })[n];
const time = (iso: string) => Date.parse(`${iso}T00:00:00Z`);

const fill = (p: ReleasingPeriod) => (p.fromFortune === 10 ? PEAK : p.fromFortune ? ANGULAR : ORDINARY);
const meaning = (p: ReleasingPeriod) => [
  p.fromFortune === 10 ? "Peak period" : p.fromFortune ? `Active period, ${ordinal(p.fromFortune)} from Fortune` : "Quieter period",
  p.loosing ? "loosing of the bond" : "",
].filter(Boolean).join(", ");

// Whole years, or whole months when the range is short, thinned to at most six.
function ticks(from: string, to: string) {
  const months = (time(to) - time(from)) / 2629800000;
  const [y, m] = from.split("-").map(Number);
  const all: { at: string; label: string }[] = [];
  for (let i = 1; i <= months + 1; i++) {
    const year = y + Math.floor((m - 1 + i) / 12), month = (m - 1 + i) % 12;
    if (months > 30 && month) continue;
    const at = `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-01`;
    if (at < to) all.push({ at, label: months > 30 ? String(year) : new Date(time(at)).toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" }) });
  }
  const step = Math.ceil(all.length / 6);
  return all.filter((_, i) => i % step === 0);
}

/** The periods in a report drawn to scale. Pointing at, tapping or tabbing to a period describes it below. */
export function ReleasingTimeline({ lots, from, to }: { lots: Record<string, ReleasingLot>; from: string; to: string }) {
  const [active, setActive] = useState<{ lot: string; row: string; p: ReleasingPeriod } | null>(null);
  const start = time(from), length = time(to) - start;
  const x = (iso: string) => Math.min(100, Math.max(0, ((time(iso) - start) / length) * 100));
  const marks = useMemo(() => ticks(from, to), [from, to]);
  const now = Date.now();
  const nowAt = now > start && now < start + length ? ((now - start) / length) * 100 : null;

  return (
    <section aria-label="Timeline" className="space-y-4 rounded-xl bg-gray-800 p-6 sm:p-8">
      <h2 className="text-xl font-semibold">Timeline</h2>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-300">
        {([["Peak period", PEAK], ["Active period", ANGULAR], ["Quieter period", ORDINARY]] as const).map(([name, color]) => (
          <li key={name} className="flex items-center gap-2"><span aria-hidden className="inline-block h-3 w-3 rounded-sm" style={{ background: color }} />{name}</li>
        ))}
        <li><span aria-hidden>↯</span> Turning point (loosing of the bond)</li>
      </ul>

      {Object.entries(lots).map(([lot, r]) => (
        <div key={lot} className="space-y-2">
          <h3 className="font-semibold">{lot === "Spirit" ? "Work and direction (Spirit)" : "Body, money and circumstances (Fortune)"}</h3>
          <div className="relative space-y-2">
            {ROWS.map(([row, name]) => r[row].length > 0 && (
              <div key={row}>
                <p className="mb-1 text-xs text-gray-400">{name}</p>
                <div className="relative h-9">
                  {r[row].map((p) => {
                    const left = x(p.start), width = x(p.end) - left;
                    const on = active?.p === p;
                    return (
                      <button key={p.start + p.sign} type="button"
                        aria-label={`${p.sign}, ${longDate(p.start)} to ${longDate(p.end)}. ${meaning(p)}`}
                        onMouseEnter={() => setActive({ lot, row: name, p })} onFocus={() => setActive({ lot, row: name, p })} onClick={() => setActive({ lot, row: name, p })}
                        className="absolute inset-y-0 px-px focus:outline-none" style={{ left: `${left}%`, width: `${width}%` }}>
                        <span className={`block h-full truncate rounded px-0.5 text-center text-xs leading-9 font-semibold text-white ${on ? "ring-2 ring-white" : ""}`} style={{ background: fill(p) }}>
                          {width >= 11 ? `${p.loosing ? "↯ " : ""}${p.sign}` : width >= 2 && p.loosing ? "↯" : ""}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {nowAt !== null && <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 bg-white" style={{ left: `${nowAt}%` }} />}
          </div>
        </div>
      ))}

      <div aria-hidden className="relative h-5 text-xs text-gray-400">
        {marks.map(({ at, label }) => <span key={at} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${Math.min(96, Math.max(4, x(at)))}%` }}>{label}</span>)}
      </div>
      <p role="status" className="min-h-12 rounded-lg bg-gray-900 p-3 text-sm text-gray-200">
        {active
          ? <><strong>{active.p.sign}, {longDate(active.p.start)} to {longDate(active.p.end)}</strong>{active.p.note && <><br />{active.p.note}</>}<br /><span className="text-gray-400">{active.lot}, {active.row.toLowerCase()}: {meaning(active.p)}</span></>
          : `Point at or tap a period to see what it is about.${nowAt !== null ? " The white line is today." : ""}`}
      </p>
    </section>
  );
}
