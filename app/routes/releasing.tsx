import { useContext, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { SimpleMarkdown } from "../lib/SimpleMarkdown";
import { longDate, ReleasingTimeline, type ReleasingLot } from "../lib/ReleasingTimeline";
import { apiFetch, type Profile, type SavedEvent } from "../lib/api";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Zodiacal releasing · Pythia" }];
}

type KeyDate = { lot: string; level: number; sign: string; start: string; end: string; kind: "peak" | "loosing" | "chapter"; note?: string };
type Report = {
  id: number; eventId: number; label: string; from: string; to: string; focus: string; createdAt: string;
  summary?: string; lots?: Record<string, ReleasingLot>; keyDates?: KeyDate[]; readingSource?: "library" | "ai";
};

const FOCUS: Record<string, string> = { both: "Spirit and Fortune", spirit: "Work and direction (Spirit)", fortune: "Body, money and circumstances (Fortune)" };
const LEVEL = ["", "chapter", "sub-period", "short period"];
const LIFE_YEARS = 99;

const iso = (d: Date) => `${String(d.getFullYear()).padStart(4, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function yearsFromNow(years: number) {
  const d = new Date();
  d.setFullYear(d.getFullYear() + years);
  return iso(d);
}
const RANGES: [string, number, number][] = [["Next 12 months", 0, 1], ["Next 3 years", 0, 3], ["Next 10 years", 0, 10], ["Past 5 years", -5, 0]];

function birthDate(event?: SavedEvent) {
  const i = event?.event_data?.meta?.inputs;
  return i?.year ? `${String(i.year).padStart(4, "0")}-${String(i.month).padStart(2, "0")}-${String(i.day).padStart(2, "0")}` : null;
}
// Charts saved at 12:00 are the "unknown time" default, as on the comparison page.
const hasTime = (event: SavedEvent) => {
  const time = String(event.event_data?.meta?.inputs?.time || "").trim();
  return !!time && !/^12:00(:00)?$/.test(time);
};

export default function Releasing() {
  const { session } = useContext(SessionContext);
  const userId = session?.user.id || "";
  const navigate = useNavigate();
  const [events, setEvents] = useState<SavedEvent[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [isPlus, setIsPlus] = useState<boolean | null>(null);
  const [eventId, setEventId] = useState("");
  const [from, setFrom] = useState(yearsFromNow(0));
  const [to, setTo] = useState(yearsFromNow(1));
  const [focus, setFocus] = useState("both");
  const [useAI, setUseAI] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Report | null>(null);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const [saved, profile, past] = await Promise.all([
          apiFetch<SavedEvent[]>(`/events/${userId}`),
          apiFetch<Profile>("/profile"),
          apiFetch<{ isPlus: boolean; reports: Report[] }>("/releasing"),
        ]);
        const list = saved.map((e) => ({ ...e, event_id: Number(e.event_id) }));
        setEvents(list);
        setReports(past.reports);
        setIsPlus(past.isPlus);
        const timed = list.filter(hasTime);
        const mine = timed.find((e) => e.event_id === Number(profile.chartEventId)) || timed[0];
        if (mine) setEventId(String(mine.event_id));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't load your charts.");
      }
    })();
  }, [userId]);

  const selected = events.find((e) => String(e.event_id) === eventId);
  const born = birthDate(selected);
  const ranges = useMemo(() => {
    const list = RANGES.map(([name, a, b]) => ({ name, from: yearsFromNow(a), to: yearsFromNow(b) }));
    if (born) list.push({ name: "Whole life", from: born, to: `${String(Number(born.slice(0, 4)) + LIFE_YEARS).padStart(4, "0")}-01-01` });
    return list;
  }, [born]);
  const badRange = !!from && !!to && from >= to;

  function show(report: Report) {
    setResult(report);
    setTimeout(() => document.getElementById("releasing-report")?.scrollIntoView({ block: "start" }), 0);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!eventId || !from || !to || badRange || busy) return;
    setBusy(true); setError("");
    try {
      const report = await apiFetch<Report>("/releasing", { method: "POST", body: { eventId: Number(eventId), from, to, focus, useAI } });
      setReports((r) => [report, ...r]);
      show(report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't make the report. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Delete this saved report?")) return;
    try {
      await apiFetch(`/releasing/${id}`, { method: "DELETE" });
      setReports((r) => r.filter((x) => x.id !== id));
      if (result?.id === id) setResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete it.");
    }
  }

  // Opens a new chat with the chart selected and the report as background, as on the comparison page.
  function askAI(report: Report) {
    sessionStorage.setItem("pythia-ask-ai", JSON.stringify({
      kind: "releasing", labelA: report.label, labelB: "",
      eventIds: events.some((e) => e.event_id === report.eventId) ? [report.eventId] : [],
      context: `Zodiacal releasing, ${report.from} to ${report.to}\n${report.summary || ""}`.slice(0, 20000),
    }));
    navigate("/");
  }

  const field = "w-full rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:ring-2 focus:ring-indigo-500";

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <nav className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-indigo-300 underline">← Back to Pythia</Link>
          <Link to="/plus" className="text-indigo-300 underline">Pythia Plus</Link>
        </nav>

        <section className="space-y-5 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8">
          <header>
            <h1 className="font-serif text-3xl font-bold">Zodiacal releasing</h1>
            <p className="mt-2 text-gray-300">
              An ancient timing technique that divides a life into chapters. Choose a chart and any stretch of time to
              see its chapters, peak periods and turning points.
            </p>
          </header>

          {isPlus === null && !error && <p role="status" className="text-gray-300">Loading…</p>}

          {isPlus === false && (
            <div className="space-y-3 rounded-lg border border-indigo-700 bg-indigo-950 p-5">
              <p className="font-semibold">Releasing reports are part of Pythia Plus.</p>
              <p className="text-sm text-indigo-100">Each report has exact dates, a timeline, and a written reading tied to your own chart, for any range from a few weeks to a whole life.</p>
              <Link to="/plus" className="inline-block rounded-lg bg-indigo-600 px-6 py-3 font-bold hover:bg-indigo-700">See Pythia Plus</Link>
            </div>
          )}

          {isPlus && (
            <form onSubmit={create} className="space-y-5">
              <label htmlFor="releasing-chart" className="block space-y-1">
                <span className="text-sm text-gray-300">Chart</span>
                <select id="releasing-chart" className={field} value={eventId} onChange={(e) => setEventId(e.target.value)} disabled={busy}>
                  <option value="" disabled>Choose a chart…</option>
                  {events.map((e) => <option key={e.event_id} value={e.event_id} disabled={!hasTime(e)}>{e.label}{hasTime(e) ? "" : " (needs a birth time)"}</option>)}
                </select>
              </label>
              {!events.some(hasTime) && <p className="text-sm text-amber-300">Save a chart with its exact birth time on the <Link to="/" className="underline">main page</Link> first.</p>}

              <fieldset className="space-y-3">
                <legend className="text-sm text-gray-300">Time range</legend>
                <div className="flex flex-wrap gap-2">
                  {ranges.map((r) => {
                    const on = r.from === from && r.to === to;
                    return (
                      <button key={r.name} type="button" aria-pressed={on} disabled={busy} onClick={() => { setFrom(r.from); setTo(r.to); }}
                        className={`rounded-lg px-4 py-2 text-sm font-medium ${on ? "bg-indigo-600 text-white" : "bg-gray-700 text-gray-200 hover:bg-gray-600"}`}>{r.name}</button>
                    );
                  })}
                </div>
                <div className="flex flex-col gap-4 sm:flex-row">
                  <label htmlFor="releasing-from" className="block flex-1 space-y-1">
                    <span className="text-sm text-gray-300">From</span>
                    <input id="releasing-from" type="date" required className={`${field} [color-scheme:dark]`} value={from} onChange={(e) => setFrom(e.target.value)} disabled={busy} />
                  </label>
                  <label htmlFor="releasing-to" className="block flex-1 space-y-1">
                    <span className="text-sm text-gray-300">To</span>
                    <input id="releasing-to" type="date" required className={`${field} [color-scheme:dark]`} value={to} onChange={(e) => setTo(e.target.value)} disabled={busy} />
                  </label>
                </div>
                {badRange && <p role="alert" className="text-sm text-amber-300">The end date must be after the start date.</p>}
                <p className="text-xs text-gray-400">Ranges up to 3 years also show the shorter periods, down to a few weeks.</p>
              </fieldset>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <label htmlFor="releasing-focus" className="block flex-1 space-y-1">
                  <span className="text-sm text-gray-300">Focus</span>
                  <select id="releasing-focus" className={field} value={focus} onChange={(e) => setFocus(e.target.value)} disabled={busy}>
                    {Object.entries(FOCUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <button type="submit" disabled={busy || !eventId || !from || !to || badRange}
                  className="rounded-lg bg-indigo-600 px-8 py-3 font-bold transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {busy ? "Making report…" : "Get report"}
                </button>
              </div>

              <div className="space-y-1">
                <label className="flex min-h-11 w-fit items-center gap-3 text-sm text-gray-200">
                  <input type="checkbox" checked={useAI} disabled={busy} onChange={(e) => setUseAI(e.target.checked)} aria-describedby="releasing-ai-help" className="size-4 accent-indigo-500" />
                  Use AI
                </label>
                <p id="releasing-ai-help" className="text-xs text-gray-400">
                  {useAI ? "Sends the calculated periods and chart placements to Google Gemini and uses one question from your daily AI allowance."
                    : "Pythia writes the report from its interpretation library and the periods calculated for this chart."}
                </p>
              </div>
              {busy && <p role="status" className="text-indigo-200">{useAI ? "Gemini is writing the report…" : "Calculating the periods…"}</p>}
            </form>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}
        </section>

        {result && (
          <div id="releasing-report" className="space-y-6">
            <Highlights report={result} />
            {result.lots && <ReleasingTimeline key={result.id} lots={result.lots} from={result.from} to={result.to} />}
            <article className="space-y-3 rounded-xl border border-indigo-800 bg-gray-800 p-6 sm:p-8">
              <h2 className="font-serif text-2xl font-bold">Full report</h2>
              <p className="text-sm text-indigo-300">{FOCUS[result.focus] || result.focus} · {result.readingSource === "ai" ? "AI report" : "Library report"}</p>
              {result.readingSource === "library" && <p role="note" className="rounded-lg border border-indigo-800 bg-indigo-950/60 px-4 py-3 text-sm text-indigo-100">No AI was used to write this report. It is built from Pythia’s interpretation library and the periods calculated for this chart.</p>}
              <SimpleMarkdown sections text={result.summary || "This report couldn't be opened."} />
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-indigo-700 bg-indigo-950 p-4">
                <p className="flex-1 text-sm text-indigo-100">Have questions about this report? Ask the AI.</p>
                <button type="button" onClick={() => askAI(result)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700">Ask AI in a new chat</button>
              </div>
            </article>
          </div>
        )}

        {reports.length > 0 && (
          <section className="space-y-3 rounded-xl bg-gray-800 p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Your past reports</h2>
            <ul className="space-y-2">
              {reports.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-900 p-4">
                  <button type="button" className="text-left font-semibold hover:underline" onClick={() => show(r)}>
                    {r.label}, {longDate(r.from)} to {longDate(r.to)}
                  </button>
                  <span className="text-xs text-gray-400">
                    {FOCUS[r.focus] || r.focus} · {r.readingSource === "ai" ? "AI report" : "Library report"}
                    <button type="button" className="ml-3 text-red-300 underline" aria-label={`Delete report for ${r.label}, ${longDate(r.from)} to ${longDate(r.to)}`} onClick={() => void remove(r.id)}>Delete</button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}

// The dates that stand out, side by side like a comparison's strengths and challenges.
function Highlights({ report }: { report: Report }) {
  const dates = report.keyDates || [];
  const group = (kinds: string[]) => dates.filter((d) => kinds.includes(d.kind)).sort((a, b) => a.level - b.level).slice(0, 6).sort((a, b) => a.start.localeCompare(b.start));
  const cards = [
    { title: "Peak periods", items: group(["peak"]), empty: "No peak periods in this range." },
    { title: "Turning points", items: group(["loosing", "chapter"]), empty: "No turning points in this range." },
  ];
  return (
    <section className="space-y-4 rounded-xl bg-gray-800 p-6 sm:p-8">
      <h2 className="font-serif text-2xl font-bold">{report.label}</h2>
      <p className="text-gray-300">{longDate(report.from)} to {longDate(report.to)}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map(({ title, items, empty }) => (
          <div key={title} className="space-y-3 rounded-lg bg-gray-900 p-4">
            <h3 className="font-semibold">{title}</h3>
            {!items.length && <p className="text-sm text-gray-400">{empty}</p>}
            <ul className="space-y-3">
              {items.map((d) => (
                <li key={[d.lot, d.level, d.kind, d.start].join()} className="text-sm">
                  <strong className="block text-white">{d.kind === "peak" ? `${longDate(d.start)} to ${longDate(d.end)}` : longDate(d.start)}</strong>
                  {d.note && <span className="block text-gray-200">{d.note}</span>}
                  <span className="text-gray-400">
                    {d.lot}: {d.kind === "chapter" ? `${d.sign} chapter begins` : d.kind === "loosing" ? `loosing of the bond into ${d.sign}` : `${d.sign} ${LEVEL[d.level]}`}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
