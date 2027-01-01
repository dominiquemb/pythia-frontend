import { useContext, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { SimpleMarkdown } from "../lib/SimpleMarkdown";
import { TransitCalendar, type Calendar } from "../lib/TransitCalendar";
import { apiFetch, type Profile, type SavedEvent } from "../lib/api";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Yearly Horoscope · Pythia" }];
}

type Influence = { when: string; text: string; detail: string };
type Horoscope = {
  id: number; eventId: number; label: string; year: number; createdAt: string;
  summary?: string; openings?: Influence[]; tests?: Influence[]; readingSource?: "library" | "ai";
};

const YEAR = 2027;

// Charts saved at 12:00 are the "unknown time" default, as on the comparison page.
const hasTime = (event: SavedEvent) => {
  const time = String(event.event_data?.meta?.inputs?.time || "").trim();
  return !!time && !/^12:00(:00)?$/.test(time);
};

export default function Horoscopes() {
  const { session } = useContext(SessionContext);
  const userId = session?.user.id || "";
  const navigate = useNavigate();
  const [events, setEvents] = useState<SavedEvent[]>([]);
  const [reports, setReports] = useState<Horoscope[]>([]);
  const [isPlus, setIsPlus] = useState<boolean | null>(null);
  const [eventId, setEventId] = useState("");
  const [useAI, setUseAI] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Horoscope | null>(null);
  const [calendar, setCalendar] = useState<Calendar | null>(null);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const [saved, profile, past] = await Promise.all([
          apiFetch<SavedEvent[]>(`/events/${userId}`),
          apiFetch<Profile>("/profile"),
          apiFetch<{ isPlus: boolean; reports: Horoscope[] }>("/horoscopes"),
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

  // Worked out when a horoscope is opened, so the ones saved earlier have it too. The reading stands without it.
  const shownId = result?.id, shownEvent = result?.eventId, shownYear = result?.year;
  useEffect(() => {
    setCalendar(null);
    if (!shownId || !shownEvent || !shownYear) return;
    let current = true;
    const query = new URLSearchParams({ eventId: String(shownEvent), year: String(shownYear), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    apiFetch<Calendar>(`/horoscopes/calendar?${query}`).then((c) => { if (current) setCalendar(c); }).catch(() => undefined);
    return () => { current = false; };
  }, [shownId, shownEvent, shownYear]);

  function show(report: Horoscope) {
    setResult(report);
    setTimeout(() => document.getElementById("horoscope")?.scrollIntoView({ block: "start" }), 0);
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!eventId || busy) return;
    setBusy(true); setError("");
    try {
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const report = await apiFetch<Horoscope>("/horoscopes", { method: "POST", body: { eventId: Number(eventId), year: YEAR, timeZone, useAI } });
      setReports((r) => [report, ...r]);
      show(report);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't make the horoscope. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Delete this saved horoscope?")) return;
    try {
      await apiFetch(`/horoscopes/${id}`, { method: "DELETE" });
      setReports((r) => r.filter((x) => x.id !== id));
      if (result?.id === id) setResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete it.");
    }
  }

  // Opens a new chat with the chart selected and the horoscope as background, as on the comparison page.
  function askAI(report: Horoscope) {
    sessionStorage.setItem("pythia-ask-ai", JSON.stringify({
      kind: "horoscope", labelA: report.label, labelB: "",
      eventIds: events.some((e) => e.event_id === report.eventId) ? [report.eventId] : [],
      context: `Personal horoscope for ${report.year}\n${report.summary || ""}`.slice(0, 60000),
    }));
    navigate("/");
  }

  const source = (r: Horoscope) => (r.readingSource === "ai" ? "AI horoscope" : "Library horoscope");

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <nav className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-indigo-300 underline">← Back to Pythia</Link>
          <Link to="/monthly-horoscope" className="text-indigo-300 underline">Free Monthly Horoscope</Link>
        </nav>

        <section className="space-y-5 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8">
          <header>
            <h1 className="font-serif text-3xl font-bold">Yearly Horoscope</h1>
            <p className="mt-2 text-gray-300">
              A horoscope for the whole of {YEAR}, made from your own birth chart rather than your sun sign. It covers love,
              work, money and wellbeing, and then every month in turn, with the dates that matter to you.
            </p>
          </header>

          {isPlus === null && !error && <p role="status" className="text-gray-300">Loading…</p>}

          {isPlus === false && (
            <div className="space-y-3 rounded-lg border border-indigo-700 bg-indigo-950 p-5">
              <p className="font-semibold">Personal horoscopes are part of Pythia Plus.</p>
              <p className="text-sm text-indigo-100">You get your year at a glance, its strongest influences with exact dates, and a reading for each month.</p>
              <Link to="/plus" className="inline-block rounded-lg bg-indigo-600 px-6 py-3 font-bold hover:bg-indigo-700">See Pythia Plus</Link>
            </div>
          )}

          {isPlus && (
            <form onSubmit={create} className="space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <label htmlFor="horoscope-chart" className="block flex-1 space-y-1">
                  <span className="text-sm text-gray-300">Chart</span>
                  <select id="horoscope-chart" className="w-full rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:ring-2 focus:ring-indigo-500" value={eventId} onChange={(e) => setEventId(e.target.value)} disabled={busy}>
                    <option value="" disabled>Choose a chart…</option>
                    {events.map((e) => <option key={e.event_id} value={e.event_id} disabled={!hasTime(e)}>{e.label}{hasTime(e) ? "" : " (needs a birth time)"}</option>)}
                  </select>
                </label>
                <button type="submit" disabled={busy || !eventId}
                  className="rounded-lg bg-indigo-600 px-8 py-3 font-bold transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                  {busy ? "Making horoscope…" : "Get horoscope"}
                </button>
              </div>
              {!events.some(hasTime) && <p className="text-sm text-amber-300">Save a chart with its exact birth time on the <Link to="/" className="underline">main page</Link> first.</p>}

              <div className="space-y-1">
                <label className="flex min-h-11 w-fit items-center gap-3 text-sm text-gray-200">
                  <input type="checkbox" checked={useAI} disabled={busy} onChange={(e) => setUseAI(e.target.checked)} aria-describedby="horoscope-ai-help" className="size-4 accent-indigo-500" />
                  Use AI
                </label>
                <p id="horoscope-ai-help" className="text-xs text-gray-400">
                  {useAI ? "Sends the calculated dates, chart placements and chart name to Google Gemini and uses one question from your daily AI allowance."
                    : "Pythia writes the horoscope from its interpretation library and the dates calculated for this chart."}
                </p>
              </div>
              {busy && <p role="status" className="text-indigo-200">{useAI ? "Gemini is writing the horoscope…" : "Calculating the year…"}</p>}
            </form>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}
        </section>

        {result && (
          <div id="horoscope" className="space-y-6">
            <section className="space-y-4 rounded-xl bg-gray-800 p-6 sm:p-8">
              <h2 className="font-serif text-2xl font-bold">{result.label}, {result.year}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <Influences title="When things flow" items={result.openings} empty="No easy influence stands out this year." />
                <Influences title="When to take care" items={result.tests} empty="No difficult influence stands out this year." />
              </div>
            </section>
            {calendar && <TransitCalendar key={result.id} calendar={calendar} />}
            <article className="space-y-3 rounded-xl border border-indigo-800 bg-gray-800 p-6 sm:p-8">
              <h2 className="font-serif text-2xl font-bold">Full horoscope</h2>
              <p className="text-sm text-indigo-300">{source(result)}</p>
              {result.readingSource === "library" && <p role="note" className="rounded-lg border border-indigo-800 bg-indigo-950/60 px-4 py-3 text-sm text-indigo-100">No AI was used to write this horoscope. It is built from Pythia’s interpretation library and the dates calculated for this chart.</p>}
              <SimpleMarkdown sections contents text={result.summary || "This horoscope couldn't be opened."} />
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-indigo-700 bg-indigo-950 p-4">
                <p className="flex-1 text-sm text-indigo-100">Have questions about your year? Ask the AI.</p>
                <button type="button" onClick={() => askAI(result)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700">Ask AI in a new chat</button>
              </div>
            </article>
          </div>
        )}

        {reports.length > 0 && (
          <section className="space-y-3 rounded-xl bg-gray-800 p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Your saved horoscopes</h2>
            <ul className="space-y-2">
              {reports.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-900 p-4">
                  <button type="button" className="text-left font-semibold hover:underline" onClick={() => show(r)}>{r.label}, {r.year}</button>
                  <span className="text-xs text-gray-400">
                    {source(r)} · made {new Date(r.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                    <button type="button" className="ml-3 text-red-300 underline" aria-label={`Delete horoscope for ${r.label}, ${r.year}`} onClick={() => void remove(r.id)}>Delete</button>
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

function Influences({ title, items = [], empty }: { title: string; items?: Influence[]; empty: string }) {
  return (
    <div className="space-y-3 rounded-lg bg-gray-900 p-4">
      <h3 className="font-semibold">{title}</h3>
      {!items.length && <p className="text-sm text-gray-400">{empty}</p>}
      <ul className="space-y-3">
        {items.map((i) => (
          <li key={i.detail} className="text-sm">
            <strong className="block text-white">{i.when}</strong>
            <span className="block text-gray-200">{i.text}</span>
            <span className="text-gray-400">{i.detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
