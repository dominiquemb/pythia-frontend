import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { SimpleMarkdown } from "../lib/SimpleMarkdown";
import { Avatar } from "../lib/ChartExtras";
import { useAspectLinks } from "../lib/AspectLinks";
import { MatchHeader, RELATIONSHIPS } from "../lib/MatchHeader";
import {
  apiFetch, LOOKING_FOR, signsLine,
  type Comparison, type Profile, type SavedEvent,
} from "../lib/api";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Compare charts · Pythia" }];
}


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
  const navigate = useNavigate();

  const [events, setEvents] = useState<SavedEvent[]>([]);
  const [me, setMe] = useState<Profile | null>(null);
  const [people, setPeople] = useState<Profile[]>([]);
  const [history, setHistory] = useState<Comparison[]>([]);
  const [loadError, setLoadError] = useState("");

  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [relationship, setRelationship] = useState("general");
  const [useAI, setUseAI] = useState(false);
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
    const eventTarget = eventParam ? `event:${eventParam}` : null;
    const userTarget = withUser ? `user:${withUser}` : null;
    const firstOther = (skip: (string | null)[]) => options.find((o) => !skip.includes(o.value))?.value || "";
    let defA = "", defB = "";
    if (userTarget && has(userTarget)) {
      // Comparing you with a member: you first, them second.
      defA = has("me") ? "me" : firstOther([userTarget]);
      defB = userTarget;
    } else if (eventTarget && has(eventTarget)) {
      // The chart whose Compare button was clicked is the subject (first); second is you, else someone else.
      if (eventTarget === meEvent) {
        defA = "me";
        defB = firstOther(["me", meEvent]);
      } else {
        defA = eventTarget;
        defB = has("me") ? "me" : firstOther([eventTarget]);
      }
    } else {
      defA = has("me") ? "me" : options[0]?.value || "";
      defB = firstOther([defA, defA === "me" ? meEvent : null]);
    }
    const explicit = (userTarget && has(userTarget)) || (eventTarget && has(eventTarget));
    setA((cur) => (explicit ? defA : cur || defA));
    setB((cur) => (explicit ? defB : cur || defB));
  }, [options, params, me]);

  // Hands the comparison to the main chat page as a new conversation.
  function askAI(c: Comparison) {
    const ids = [c.subjectA, c.subjectB].map((key) => {
      if (!key) return null;
      if (key.startsWith("event:")) return Number(key.slice(6));
      if (key === `user:${userId}` && me?.chartEventId) return Number(me.chartEventId);
      return null; // another member's chart can't be selected in chat; the reading itself is passed along
    }).filter((id): id is number => Number.isInteger(id) && events.some((e) => e.event_id === id));
    const context = c.summary.replace(/\s*\[\[aspect:\d+\]\]/g, "").slice(0, 8000);
    sessionStorage.setItem("pythia-ask-ai", JSON.stringify({ labelA: c.labelA, labelB: c.labelB, eventIds: [...new Set(ids)], context }));
    navigate("/");
  }

  async function compare() {
    if (!a || !b || a === b || busy) return;
    setBusy(true); setError("");
    try {
      const res = await apiFetch<Comparison>("/synastry", {
        method: "POST",
        body: { a: toSubject(a, userId), b: toSubject(b, userId), relationship, useAI },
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

  const distinctCharts = wheelKeys[0] !== wheelKeys[1];
  const aspectLinks = useAspectLinks({
    chartA: distinctCharts ? wheelA : null,
    chartB: distinctCharts ? wheelB : null,
    labelA: wheelLabel(0),
    labelB: wheelLabel(1),
    references: result?.aspects,
    context: [result?.id, ...wheelKeys].join(":"),
  });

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
          renderText={aspectLinks.renderText}
          state={busy ? "busy" : result ? "done" : "idle"}
        />

        {result?.readingSource === "library" && (
          <p role="note" className="rounded-lg border border-indigo-800 bg-indigo-950/60 px-4 py-3 text-sm text-indigo-100">
  No AI was used to create this comparison chart or its descriptions. They are built from Pythia’s interpretation library and the calculated aspects between the two charts.
</p>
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
          <div className="space-y-1">
            <label className="flex min-h-11 w-fit items-center gap-3 text-sm text-gray-200">
              <input type="checkbox" checked={useAI} disabled={busy} onChange={(event) => setUseAI(event.target.checked)}
                aria-describedby="compare-ai-help" className="size-4 accent-indigo-500" />
              Use AI
            </label>
            <p id="compare-ai-help" className="text-xs text-gray-400">
              {useAI ? "Sends both charts to Google Gemini and uses one question from your daily AI allowance."
                : "Pythia builds the reading from its interpretation library and the aspects between these charts."}
            </p>
          </div>

          {busy && <p role="status" className="text-indigo-200">{useAI ? "Gemini is writing the comparison…" : "Comparing both charts…"}</p>}
          {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}

          {result && (
            <article className="space-y-3 rounded-lg border border-indigo-800 bg-gray-900 p-5">
              <h2 className="font-serif text-2xl font-bold">{result.labelA} ✦ {result.labelB}</h2>
              <p className="text-sm text-indigo-300">{RELATIONSHIPS[result.relationship] || result.relationship} · {result.readingSource === "library" ? "Library reading" : "AI reading"}</p>
              <ShareControls result={result} onChange={(shareToken) => {
                setResult((r) => (r && r.id === result.id ? { ...r, shareToken } : r));
                setHistory((h) => h.map((c) => (c.id === result.id ? { ...c, shareToken } : c)));
              }} />
              <SimpleMarkdown text={result.summary} renderText={aspectLinks.renderText} />
              <div className="flex flex-wrap items-center gap-3 rounded-lg border border-indigo-700 bg-indigo-950 p-4">
                <p className="flex-1 text-sm text-indigo-100">Have questions about this comparison? Ask the AI.</p>
                <button type="button" onClick={() => askAI(result)}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700">Ask AI in a new chat</button>
              </div>
            </article>
          )}
        </section>

        {aspectLinks.wheel}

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
                      {RELATIONSHIPS[c.relationship] || c.relationship} · {c.readingSource === "library" ? "Library reading" : "AI reading"} · {new Date(c.createdAt).toLocaleDateString()}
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

// Make a comparison publicly viewable by link, copy the link, or stop sharing.
function ShareControls({ result, onChange }: { result: Comparison; onChange: (token: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const url = result.shareToken ? `${window.location.origin}/s/${result.shareToken}` : "";

  async function copy(link: string) {
    try { await navigator.clipboard.writeText(link); setNote("Link copied."); }
    catch { setNote("Copy the link above to share it."); }
  }
  async function share() {
    setBusy(true); setNote("");
    try {
      const { shareToken } = await apiFetch<{ shareToken: string }>(`/synastry/${result.id}/share`, { method: "POST" });
      onChange(shareToken);
      await copy(`${window.location.origin}/s/${shareToken}`);
    } catch (e) { setNote(e instanceof Error ? e.message : "Couldn't create a link."); }
    finally { setBusy(false); }
  }
  async function unshare() {
    if (!window.confirm("Stop sharing? The link will stop working.")) return;
    setBusy(true); setNote("");
    try { await apiFetch(`/synastry/${result.id}/share`, { method: "DELETE" }); onChange(null); setNote("Sharing stopped."); }
    catch (e) { setNote(e instanceof Error ? e.message : "Couldn't stop sharing."); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-2 rounded-lg border border-gray-700 p-3">
      {url ? (
        <>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input readOnly value={url} aria-label="Public link" onFocus={(e) => e.target.select()}
              className="flex-1 rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-sm text-gray-100" />
            <button type="button" onClick={() => void copy(url)} disabled={busy}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700">Copy link</button>
            <button type="button" onClick={() => void unshare()} disabled={busy}
              className="rounded-md border border-gray-500 px-4 py-2 text-sm text-gray-200 hover:border-red-400 hover:text-red-200">Stop sharing</button>
          </div>
          <p className="text-xs text-gray-400">Anyone with this link can see the photos, pros and cons, chart wheel and summary. Birth dates, times and places aren't shown.</p>
        </>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => void share()} disabled={busy}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50">
            {busy ? "Creating link…" : "Share"}
          </button>
          <span className="text-xs text-gray-400">Creates a public link anyone can open, no sign-in needed.</span>
        </div>
      )}
      {note && <p role="status" className="text-sm text-indigo-200">{note}</p>}
    </div>
  );
}
