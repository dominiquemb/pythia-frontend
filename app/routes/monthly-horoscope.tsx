import { useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { SimpleMarkdown } from "../lib/SimpleMarkdown";
import { TransitCalendar, type Calendar } from "../lib/TransitCalendar";
import { apiFetch, type Profile, type SavedEvent } from "../lib/api";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Monthly Horoscope · Pythia" }];
}

type Monthly = { eventId: number; label: string; month: string; title: string; timeKnown: boolean; sunSign: string; summary: string; calendar?: Calendar };

/** This month and the next, by the reader's own calendar. */
function monthChoices(now = new Date()) {
  return [0, 1].map((ahead) => {
    const d = new Date(now.getFullYear(), now.getMonth() + ahead, 1);
    return { id: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, name: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
  });
}
/** In the last three days of a month, the next one is the more useful place to start. */
function startingMonth(now = new Date()) {
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate();
  return monthChoices(now)[daysLeft < 3 ? 1 : 0].id;
}

export default function MonthlyHoroscope() {
  const { session } = useContext(SessionContext);
  const userId = session?.user.id || "";
  const navigate = useNavigate();
  const [events, setEvents] = useState<SavedEvent[] | null>(null);
  const [eventId, setEventId] = useState("");
  const [months] = useState(() => monthChoices());
  const [month, setMonth] = useState(() => startingMonth());
  const [result, setResult] = useState<Monthly | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const [saved, profile] = await Promise.all([apiFetch<SavedEvent[]>(`/events/${userId}`), apiFetch<Profile>("/profile")]);
        const list = saved.map((e) => ({ ...e, event_id: Number(e.event_id) }));
        setEvents(list);
        const mine = list.find((e) => e.event_id === Number(profile.chartEventId)) || list[0];
        if (mine) setEventId(String(mine.event_id));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't load your charts.");
      }
    })();
  }, [userId]);

  useEffect(() => {
    if (!eventId) return;
    let current = true;
    setResult(null); setError("");
    const query = new URLSearchParams({ eventId, month, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
    apiFetch<Monthly>(`/horoscopes/month?${query}`)
      .then((r) => { if (current) setResult(r); })
      .catch((e) => { if (current) setError(e instanceof Error ? e.message : "Couldn't make the horoscope. Try again."); });
    return () => { current = false; };
  }, [eventId, month, retry]);

  // Opens a new chat with the chart selected and the horoscope as background, as on the comparison page.
  function askAI(r: Monthly) {
    sessionStorage.setItem("pythia-ask-ai", JSON.stringify({ kind: "month", labelA: r.label, labelB: "", eventIds: [r.eventId], context: `Personal horoscope for ${r.title}\n${r.summary}`.slice(0, 30000) }));
    navigate("/");
  }

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <nav className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-indigo-300 underline">← Back to Pythia</Link>
          <Link to="/horoscopes" className="text-indigo-300 underline">Yearly Horoscope</Link>
        </nav>

        <section className="space-y-5 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8">
          <header>
            <h1 className="font-serif text-3xl font-bold">Monthly Horoscope</h1>
            <p className="mt-2 text-gray-300">Your month, week by week, made from your own birth chart. It’s free for everyone, and no AI is used to write it.</p>
          </header>
          {!events && !error && <p role="status" className="text-gray-300">Loading…</p>}
          {events && !events.length && <p className="text-amber-300">Save your birth chart on the <Link to="/" className="underline">main page</Link> first, and your horoscope will appear here.</p>}
          {!!events?.length && (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <label htmlFor="monthly-chart" className="block flex-1 space-y-1">
                <span className="text-sm text-gray-300">Chart</span>
                <select id="monthly-chart" className="w-full rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:ring-2 focus:ring-indigo-500" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                  {events.map((e) => <option key={e.event_id} value={e.event_id}>{e.label}</option>)}
                </select>
              </label>
              <div role="group" aria-label="Month" className="flex gap-2">
                {months.map((m) => (
                  <button key={m.id} type="button" aria-pressed={month === m.id} onClick={() => setMonth(m.id)}
                    className={`min-h-12 flex-1 rounded-lg px-4 py-2 text-sm font-medium sm:flex-none ${month === m.id ? "bg-indigo-600 text-white" : "bg-gray-700 text-gray-200 hover:bg-gray-600"}`}>{m.name}</button>
                ))}
              </div>
            </div>
          )}
          {eventId && !result && !error && <p role="status" className="text-indigo-200">Reading your month…</p>}
          {error && (
            <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-red-900/50 p-3 text-red-200">
              <span>{error}</span>
              {eventId && <button type="button" className="underline" onClick={() => setRetry((n) => n + 1)}>Try again</button>}
            </div>
          )}
        </section>

        {result?.calendar && <TransitCalendar key={`${result.eventId} ${result.month}`} calendar={result.calendar} />}

        {result && (
          <article className="space-y-3 rounded-xl border border-indigo-800 bg-gray-800 p-6 sm:p-8">
            <h2 className="font-serif text-2xl font-bold">{result.label}, {result.title}</h2>
            {!result.timeKnown && <p role="note" className="rounded-lg border border-indigo-800 bg-indigo-950/60 px-4 py-3 text-sm text-indigo-100">This chart has no birth time, so the reading starts from its Sun sign, {result.sunSign}, as newspaper horoscopes do. Add the exact time to the chart for a more personal one.</p>}
            <SimpleMarkdown sections text={result.summary} />
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-indigo-700 bg-indigo-950 p-4">
              <p className="flex-1 text-sm text-indigo-100">Have questions about your month? Ask the AI.</p>
              <button type="button" onClick={() => askAI(result)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700">Ask AI in a new chat</button>
            </div>
            <p className="text-sm text-gray-300">Want the whole year? The <Link to="/horoscopes" className="text-indigo-300 underline">Yearly Horoscope</Link> is part of Pythia Plus.</p>
          </article>
        )}
      </div>
    </main>
  );
}
