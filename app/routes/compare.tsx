import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { SimpleMarkdown } from "../lib/SimpleMarkdown";
import { Avatar } from "../lib/ChartExtras";
import { BiWheel } from "../lib/BiWheel";
import {
  apiFetch, LOOKING_FOR, signsLine,
  type Comparison, type Profile, type SavedEvent,
} from "../lib/api";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Compare charts · Pythia" }];
}

const RELATIONSHIPS: Record<string, string> = {
  general: "Any relationship",
  romantic: "Romantic",
  friendship: "Friendship",
  work: "Work",
  family: "Family",
};

type Option = { value: string; label: string; group: string; photo?: string | null };

// Option values: "me", "event:<id>", "user:<uuid>"
function toSubject(value: string, userId: string) {
  if (value === "me") return { type: "user", id: userId };
  const [type, id] = value.split(":");
  return { type, id };
}

export default function Compare() {
  const { session } = useContext(SessionContext);
  const userId = session?.user.id || "";
  const [params] = useSearchParams();

  const [events, setEvents] = useState<SavedEvent[]>([]);
  const [me, setMe] = useState<Profile | null>(null);
  const [people, setPeople] = useState<Profile[]>([]);
  const [history, setHistory] = useState<Comparison[]>([]);
  const [loadError, setLoadError] = useState("");

  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [relationship, setRelationship] = useState("general");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Comparison | null>(null);
  const [userCharts, setUserCharts] = useState<Record<string, any>>({});

  const load = useCallback(async () => {
    if (!userId) return;
    setLoadError("");
    try {
      const [ev, profile, list, past] = await Promise.all([
        apiFetch<SavedEvent[]>(`/events/${userId}`),
        apiFetch<Profile>("/profile"),
        apiFetch<Profile[]>("/profiles"),
        apiFetch<Comparison[]>("/synastry"),
      ]);
      setEvents(ev.map(({ event_id, label, photo_url, event_data }) => ({ event_id: Number(event_id), label, photo_url, event_data })));
      setMe(profile);
      setPeople(list);
      setHistory(past);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "Couldn't load your charts.");
    }
  }, [userId]);

  useEffect(() => { void load(); }, [load]);

  const options = useMemo<Option[]>(() => {
    const list: Option[] = [];
    if (me?.chartEventId) list.push({ value: "me", label: me.displayName ? `You (${me.displayName})` : "You", group: "You", photo: me.photoUrl });
    for (const ev of events) list.push({ value: `event:${ev.event_id}`, label: ev.label, group: "Your saved charts", photo: ev.photo_url });
    for (const p of people) {
      const tag = p.lookingFor ? ` · ${LOOKING_FOR[p.lookingFor] || p.lookingFor}` : "";
      list.push({ value: `user:${p.userId}`, label: `${p.displayName}${tag}`, group: "Pythia members", photo: p.photoUrl });
    }
    return list;
  }, [me, events, people]);

  // Sensible defaults: you vs. ?with=<user> or ?event=<saved chart>, else you vs. your first other chart.
  useEffect(() => {
    if (!options.length) return;
    const has = (v: string) => options.some((o) => o.value === v);
    const meEvent = me?.chartEventId ? `event:${me.chartEventId}` : null;
    const withUser = params.get("with");
    const eventParam = params.get("event");
    let target = withUser ? `user:${withUser}` : eventParam ? `event:${eventParam}` : null;
    if (target && (!has(target) || target === meEvent)) target = null;
    const defaultA = has("me") ? "me" : options.find((o) => o.value !== target)?.value || "";
    setA((cur) => cur || defaultA);
    setB((cur) => {
      if (cur) return cur;
      if (target) return target;
      const skip = new Set([defaultA, defaultA === "me" ? meEvent : null]);
      return options.find((o) => !skip.has(o.value))?.value || "";
    });
  }, [options, params, me]);

  async function compare() {
    if (!a || !b || a === b || busy) return;
    setBusy(true); setError(""); setResult(null);
    try {
      const res = await apiFetch<Comparison>("/synastry", {
        method: "POST",
        body: { a: toSubject(a, userId), b: toSubject(b, userId), relationship },
      });
      setResult(res);
      setHistory((h) => [res, ...h]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The comparison failed. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!window.confirm("Delete this saved comparison?")) return;
    try {
      await apiFetch(`/synastry/${id}`, { method: "DELETE" });
      setHistory((h) => h.filter((c) => c.id !== id));
      if (result?.id === id) setResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't delete it.");
    }
  }

  // Charts for the bi-wheel: the open comparison's two charts, else the two picked charts.
  const norm = (key?: string) => (key && key === `user:${userId}` ? "me" : key || "");
  const wheelKeys = result?.subjectA && result?.subjectB ? [norm(result.subjectA), norm(result.subjectB)] : [a, b];
  const chartFor = (value: string) => {
    if (value === "me") return events.find((e) => e.event_id === me?.chartEventId)?.event_data || null;
    if (value.startsWith("event:")) return events.find((e) => `event:${e.event_id}` === value)?.event_data || null;
    if (value.startsWith("user:")) return userCharts[value.slice(5)] || null;
    return null;
  };
  useEffect(() => {
    for (const key of wheelKeys) {
      if (!key.startsWith("user:")) continue;
      const id = key.slice(5);
      if (id in userCharts) continue;
      setUserCharts((c) => ({ ...c, [id]: null }));
      apiFetch<{ chart?: any }>(`/profiles/${id}`)
        .then((p) => setUserCharts((c) => ({ ...c, [id]: p.chart || null })))
        .catch(() => {});
    }
  }, [wheelKeys[0], wheelKeys[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  const wheelA = chartFor(wheelKeys[0]);
  const wheelB = chartFor(wheelKeys[1]);
  const wheelLabel = (side: 0 | 1) =>
    (result ? (side === 0 ? result.labelA : result.labelB) : pick(wheelKeys[side])?.label) || "";

  const pick = (value: string) => {
    const o = options.find((x) => x.value === value);
    return o ? { label: o.label.replace(/ · .*$/, ""), photo: o.photo } : null;
  };

  const picker = (value: string, onChange: (v: string) => void, id: string, label: string) => (
    <label htmlFor={id} className="block flex-1 space-y-1">
      <span className="text-sm text-gray-300">{label}</span>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} disabled={busy}
        className="w-full rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:ring-2 focus:ring-indigo-500">
        <option value="" disabled>Choose a chart…</option>
        {["You", "Your saved charts", "Pythia members"].map((group) => {
          const items = options.filter((o) => o.group === group);
          return items.length ? (
            <optgroup key={group} label={group}>
              {items.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </optgroup>
          ) : null;
        })}
      </select>
    </label>
  );

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <nav className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-indigo-300 underline">← Back to Pythia</Link>
          <Link to="/profile" className="text-indigo-300 underline">Your profile</Link>
        </nav>

        <MatchHeader
          left={result ? { label: result.labelA, photo: result.photoA } : pick(a)}
          right={result ? { label: result.labelB, photo: result.photoB } : pick(b)}
          pros={result?.pros || []}
          cons={result?.cons || []}
          state={busy ? "busy" : result ? "done" : "idle"}
        />

        {wheelA?.positions && wheelB?.positions && wheelKeys[0] !== wheelKeys[1] && (
          <section aria-label="Synastry chart" className="rounded-xl bg-gray-800 p-4 shadow-2xl shadow-indigo-900/50 sm:p-6">
            <BiWheel chartA={wheelA} chartB={wheelB} labelA={wheelLabel(0)} labelB={wheelLabel(1)} />
          </section>
        )}

        <section className="space-y-5 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8">
          <header>
            <h1 className="font-serif text-3xl font-bold">Compare charts</h1>
            <p className="mt-2 text-gray-300">
              Pick two charts — yourself, one of your saved charts, or a Pythia member with a public profile — and
              get a quick synastry summary.
            </p>
          </header>

          {loadError && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{loadError}</p>}

          {!me?.chartEventId && !loadError && (
            <p className="rounded-lg bg-indigo-900/40 p-3 text-indigo-100">
              Want to compare yourself with others? <Link to="/profile" className="underline">Choose your birth chart</Link> in your profile.
            </p>
          )}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            {picker(a, setA, "compare-a", "First chart")}
            <span className="hidden pb-3 text-2xl text-indigo-300 sm:block" aria-hidden>✦</span>
            {picker(b, setB, "compare-b", "Second chart")}
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <label htmlFor="compare-rel" className="block flex-1 space-y-1">
              <span className="text-sm text-gray-300">Focus</span>
              <select id="compare-rel" value={relationship} onChange={(e) => setRelationship(e.target.value)} disabled={busy}
                className="w-full rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:ring-2 focus:ring-indigo-500">
                {Object.entries(RELATIONSHIPS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => void compare()} disabled={busy || !a || !b || a === b}
              className="rounded-lg bg-indigo-600 px-8 py-3 font-bold transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? "Comparing…" : "Compare"}
            </button>
          </div>
          {a && a === b && <p className="text-sm text-amber-300">Choose two different charts.</p>}
          <p className="text-xs text-gray-400">
            Each comparison counts as one question toward your daily limit. The two charts are sent to Google Gemini
            to write the summary.
          </p>

          {busy && <p role="status" className="text-indigo-200">Reading both charts… this usually takes 10–30 seconds.</p>}
          {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}

          {result && (
            <article className="space-y-3 rounded-lg border border-indigo-800 bg-gray-900 p-5">
              <h2 className="font-serif text-2xl font-bold">{result.labelA} ✦ {result.labelB}</h2>
              <p className="text-sm text-indigo-300">{RELATIONSHIPS[result.relationship] || result.relationship}</p>
              <SimpleMarkdown text={result.summary} />
            </article>
          )}
        </section>

        {people.length > 0 && (
          <section className="space-y-3 rounded-xl bg-gray-800 p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Pythia members</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {people.slice(0, 12).map((p) => (
                <li key={p.userId} className="flex gap-3 rounded-lg bg-gray-900 p-4">
                  <Avatar url={p.photoUrl} label={p.displayName} size={56} />
                  <div>
                  <div className="font-semibold">{p.displayName}</div>
                  <div className="text-sm text-indigo-200">{signsLine(p.signs)}</div>
                  {p.lookingFor && <div className="text-xs text-gray-400">{LOOKING_FOR[p.lookingFor] || p.lookingFor}</div>}
                  <button type="button" className="mt-2 text-sm text-indigo-300 underline" disabled={busy}
                    onClick={() => { setB(`user:${p.userId}`); if (!a || a === `user:${p.userId}`) setA(me?.chartEventId ? "me" : ""); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                    Compare with {p.displayName}
                  </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {history.length > 0 && (
          <section className="space-y-3 rounded-xl bg-gray-800 p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Your past comparisons</h2>
            <ul className="space-y-2">
              {history.map((c) => (
                <li key={c.id} className="rounded-lg bg-gray-900 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" className="text-left font-semibold hover:underline" onClick={() => {
                      setResult(c);
                      const ka = norm(c.subjectA), kb = norm(c.subjectB);
                      if (options.some((o) => o.value === ka)) setA(ka);
                      if (options.some((o) => o.value === kb)) setB(kb);
                      window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                      {c.labelA} ✦ {c.labelB}
                    </button>
                    <span className="text-xs text-gray-400">
                      {RELATIONSHIPS[c.relationship] || c.relationship} · {new Date(c.createdAt).toLocaleDateString()}
                      <button type="button" className="ml-3 text-red-300 underline" onClick={() => void remove(c.id)}>Delete</button>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}

type Side = { label: string; photo?: string | null } | null;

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
function MatchHeader({ left, right, pros, cons, state }: {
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
                {pros.map((p, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-emerald-400">✓</span><span>{p}</span></li>)}
              </ul>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-amber-300">Cons</h2>
              <ul className="space-y-2 text-sm text-gray-100">
                {cons.map((c, i) => <li key={i} className="flex gap-2"><span aria-hidden className="text-amber-400">✕</span><span>{c}</span></li>)}
              </ul>
            </div>
          </div>
        ) : (
          <p className="text-center text-gray-400">
            {state === "busy" ? "Reading both charts…"
              : state === "done" ? "No quick pros and cons for this older comparison. The full summary is below."
              : "Press Compare to see quick pros and cons."}
          </p>
        )}
      </div>
      <Person side={right} />
    </section>
  );
}
