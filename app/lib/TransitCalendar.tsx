import { useState } from "react";

type Kind = "easy" | "hard" | "moon" | "sky";
export type Calendar = {
  period: string; // "2027-01" or "2027"
  events: { date: string; kind: Kind; short: string; title: string; text: string }[];
  spans: { start: string; end: string; kind: Kind; title: string; text: string }[];
};

// Each kind has its own shape as well as its own colour.
const KINDS: Record<Kind, { mark: string; color: string; name: string }> = {
  easy: { mark: "●", color: "text-emerald-400", name: "Flowing" },
  hard: { mark: "◆", color: "text-amber-400", name: "Testing" },
  moon: { mark: "☾", color: "text-white", name: "Moon or eclipse" },
  sky: { mark: "✦", color: "text-indigo-300", name: "Change in the sky" },
};
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const pad = (n: number) => String(n).padStart(2, "0");
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const say = (iso: string, options: Intl.DateTimeFormatOptions) => utc(iso).toLocaleDateString("en-US", { timeZone: "UTC", ...options });
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
const firstBusyDay = (calendar: Calendar, month: string) => calendar.events.find((e) => e.date.startsWith(month))?.date || `${month}-01`;

/** A month at a time, with every transit on its day. Choosing a day explains it. */
export function TransitCalendar({ calendar }: { calendar: Calendar }) {
  const now = today(), wholeYear = calendar.period.length === 4;
  const [day, setDay] = useState(() => {
    if (now.startsWith(calendar.period)) return now;
    return firstBusyDay(calendar, wholeYear ? `${calendar.period}-01` : calendar.period);
  });
  const month = day.slice(0, 7), number = Number(month.slice(5));
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), number, 0)).getUTCDate();
  const events = calendar.events.filter((e) => e.date === day);
  // Whatever is exact on the chosen day is already listed as an event.
  const underWay = calendar.spans.filter((s) => s.start <= day && s.end >= day && !events.some((e) => e.title === s.title));
  const go = (to: number) => {
    const next = `${calendar.period}-${pad(to)}`;
    setDay(now.startsWith(next) ? now : firstBusyDay(calendar, next));
  };
  const arrow = "size-11 rounded-lg bg-gray-700 text-lg hover:bg-gray-600 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <section aria-labelledby="calendar-title" className="space-y-4 rounded-xl bg-gray-800 p-4 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <h2 id="calendar-title" className="font-serif text-2xl font-bold">Transit calendar</h2>
        {!wholeYear && <p className="text-gray-300">{say(day, { month: "long", year: "numeric" })}</p>}
      </div>
      {wholeYear && (
        <div className="flex items-center justify-between gap-3">
          <button type="button" className={arrow} aria-label="Previous month" disabled={number === 1} onClick={() => go(number - 1)}>‹</button>
          <select aria-label="Month" className="rounded-lg border border-gray-600 bg-gray-900 p-3 text-white" value={number} onChange={(e) => go(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{say(`${calendar.period}-${pad(i + 1)}-01`, { month: "long", year: "numeric" })}</option>)}
          </select>
          <button type="button" className={arrow} aria-label="Next month" disabled={number === 12} onClick={() => go(number + 1)}>›</button>
        </div>
      )}

      <div className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((name) => <div key={name} className="pb-1 text-center text-xs text-gray-400"><abbr title={name} className="no-underline">{name.slice(0, 3)}</abbr></div>)}
        {Array.from({ length: days }, (_, i) => {
          const date = `${month}-${pad(i + 1)}`, list = calendar.events.filter((e) => e.date === date);
          const shown = list.length > 3 ? list.slice(0, 2) : list;
          return (
            <button key={date} type="button" aria-pressed={date === day} aria-current={date === now ? "date" : undefined} onClick={() => setDay(date)}
              aria-label={`${say(date, { month: "long", day: "numeric" })}, ${list.length === 1 ? "1 event" : `${list.length || "no"} events`}`}
              style={i === 0 ? { gridColumnStart: utc(date).getUTCDay() + 1 } : undefined}
              className={`flex min-h-14 min-w-0 flex-col gap-1 rounded-lg p-1 text-left sm:min-h-24 sm:p-2 ${date === day ? "bg-indigo-950 ring-2 ring-indigo-400" : "bg-gray-900 hover:bg-gray-700"}`}>
              <span className={`text-sm ${date === now ? "font-bold text-indigo-300 underline" : "text-gray-200"}`}>{i + 1}</span>
              <span aria-hidden="true" className="flex flex-wrap gap-x-1 text-xs leading-none sm:hidden">
                {[...new Set(list.map((e) => e.kind))].map((k) => <span key={k} className={KINDS[k].color}>{KINDS[k].mark}</span>)}
              </span>
              <span aria-hidden="true" className="hidden w-full space-y-1 text-xs leading-tight text-gray-300 sm:block">
                {shown.map((e) => <span key={e.title} className="block"><span className={KINDS[e.kind].color}>{KINDS[e.kind].mark}</span> {e.short}</span>)}
                {list.length > shown.length && <span className="block text-gray-400">+{list.length - shown.length} more</span>}
              </span>
            </button>
          );
        })}
      </div>

      <ul aria-label="Key" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-300">
        {Object.values(KINDS).map((k) => <li key={k.name}><span aria-hidden="true" className={k.color}>{k.mark}</span> {k.name}</li>)}
      </ul>

      <div role="status" className="space-y-3 rounded-lg bg-gray-900 p-4">
        <h3 className="font-semibold">{say(day, { weekday: "long", month: "long", day: "numeric" })}</h3>
        {!events.length && <p className="text-sm text-gray-300">Nothing exact today.</p>}
        <ul className="space-y-3">
          {events.map((e) => (
            <li key={e.title} className="text-sm">
              <strong className="block text-white"><span aria-hidden="true" className={KINDS[e.kind].color}>{KINDS[e.kind].mark}</span> {e.title}</strong>
              <span className="text-gray-200">{e.text}</span>
            </li>
          ))}
        </ul>
        {underWay.length > 0 && (
          <div className="space-y-2 border-t border-gray-700 pt-3">
            <h4 className="text-sm font-semibold text-gray-300">In the background</h4>
            <ul className="space-y-2 text-sm">
              {underWay.map((s) => (
                <li key={s.title + s.start}>
                  <span aria-hidden="true" className={KINDS[s.kind].color}>{KINDS[s.kind].mark}</span> <span className="text-white">{s.title}</span>
                  <span className="text-gray-400"> · until {say(s.end, { month: "long", day: "numeric", ...(s.end.slice(0, 4) === day.slice(0, 4) ? {} : { year: "numeric" }) })}</span>
                  <span className="block text-gray-300">{s.text}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
