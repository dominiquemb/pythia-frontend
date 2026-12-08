import type { ReactNode } from "react";
import { Avatar } from "./ChartExtras";

export const RELATIONSHIPS: Record<string, string> = {
  general: "Any relationship",
  romantic: "Romantic",
  friendship: "Friendship",
  work: "Work",
  family: "Family",
};

export type Side = { label: string; photo?: string | null } | null;

function Person({ side }: { side: Side }) {
  return (
    <div className="flex w-full max-w-[11rem] flex-col items-center gap-2 text-center">
      {side ? (
        <Avatar url={side.photo} label={side.label} size={144} />
      ) : (
        <span className="flex h-36 w-36 items-center justify-center rounded-full border-2 border-dashed border-gray-600 text-gray-500">?</span>
      )}
      <span className="font-serif text-lg font-semibold leading-tight">{side?.label || "Choose a chart"}</span>
    </div>
  );
}

// Two photos with quick pros and cons between them.
export function MatchHeader({ left, right, pros, cons, state, renderText = (text) => text }: {
  renderText?: (text: string) => ReactNode;
  left: Side; right: Side; pros: string[]; cons: string[]; state: "idle" | "busy" | "done";
}) {
  const hasLists = pros.length > 0 || cons.length > 0;
  return (
    <section aria-label="Comparison at a glance"
      className="flex flex-col items-center gap-6 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8 md:flex-row md:items-center md:justify-between">
      <Person side={left} />
      <div className="w-full flex-1 md:px-2">
        {hasLists ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-emerald-300">Pros</h2>
              <ul className="space-y-2 text-sm text-gray-100">
                {pros.map((p, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-emerald-400">✓</span><span>{renderText(p)}</span></li>)}
              </ul>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-amber-300">Cons</h2>
              <ul className="space-y-2 text-sm text-gray-100">
                {cons.map((c, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-amber-400">✕</span><span>{renderText(c)}</span></li>)}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-center text-gray-400">
            {state === "busy" ? "Reading both charts…"
              : state === "done" ? "No quick pros and cons are available. The full summary is below."
              : "Press Compare to see quick pros and cons."}
          </p>
        )}
      </div>
      <Person side={right} />
    </section>
  );
}
