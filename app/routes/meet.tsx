import { useCallback, useContext, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { Avatar, useMeChart } from "../lib/ChartExtras";
import {
  apiFetch, LOOKING_FOR, signsLine,
  type MeetConversation, type MeetMessage, type MeetPerson, type Profile, type SavedEvent,
} from "../lib/api";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Meet people · Pythia" }];
}

const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const REPORT_REASONS: Record<string, string> = {
  spam: "Spam", harassment: "Harassment", inappropriate: "Inappropriate content",
  fake: "Fake or impersonation", underage: "Seems under 18", other: "Something else",
};
const field = "rounded-lg border border-gray-600 bg-gray-900 p-2 text-white focus:ring-2 focus:ring-indigo-500";

type View = "discover" | "inbox";

export default function MeetPage() {
  const { session } = useContext(SessionContext);
  const userId = session?.user.id || "";
  const [view, setView] = useState<View>("discover");
  const [chatWith, setChatWith] = useState<MeetPerson | null>(null);
  const [unread, setUnread] = useState(0);

  const refreshUnread = useCallback(async () => {
    try { setUnread((await apiFetch<{ unread: number }>("/meet/unread")).unread); } catch { /* badge only */ }
  }, []);
  useEffect(() => {
    if (!userId) return;
    void refreshUnread();
    const t = setInterval(refreshUnread, 30000);
    return () => clearInterval(t);
  }, [userId, refreshUnread]);

  const tab = (id: View, label: string, badge = 0) => (
    <button type="button" onClick={() => { setView(id); setChatWith(null); }}
      className={`rounded-lg px-5 py-2 font-medium transition ${view === id && !chatWith ? "bg-indigo-600" : "bg-gray-700 hover:bg-gray-600"}`}>
      {label}{badge > 0 && <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 text-xs">{badge}</span>}
    </button>
  );

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <nav className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-indigo-300 underline">← Back to Pythia</Link>
          <Link to="/profile" className="text-indigo-300 underline">Your profile</Link>
        </nav>
        <h1 className="font-serif text-3xl font-bold">Meet people</h1>
        <GoPublic userId={userId} />
        <div className="flex gap-2">{tab("discover", "Discover")}{tab("inbox", "Messages", unread)}</div>

        {chatWith ? (
          <Thread person={chatWith} onBack={() => { setChatWith(null); void refreshUnread(); }} />
        ) : view === "discover" ? (
          <Discover onMessage={setChatWith} />
        ) : (
          <Inbox onOpen={setChatWith} />
        )}
        <p className="text-xs text-gray-500">
          Only people with a public profile appear here. Be kind: you can block or report anyone from their message thread.
        </p>
      </div>
    </main>
  );
}

// Shown while your own profile is private: one step to make it public, right here.
function GoPublic({ userId }: { userId: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [charts, setCharts] = useState<SavedEvent[]>([]);
  const [name, setName] = useState("");
  const [chartId, setChartId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [meId, setMe] = useMeChart();

  useEffect(() => {
    if (!userId) return;
    Promise.all([apiFetch<Profile>("/profile"), apiFetch<SavedEvent[]>(`/events/${userId}`)])
      .then(([p, ev]) => {
        setProfile(p);
        setCharts(ev);
        setName(p.displayName || "");
        setChartId(p.chartEventId ? String(p.chartEventId) : "");
      })
      .catch(() => {});
  }, [userId]);

  if (!profile) return null;

  // Public already: show which chart is you (your profile uses it), and let you switch it.
  if (profile.isPublic || done) {
    const current = meId ?? (chartId ? Number(chartId) : null);
    return (
      <div role="status" className="space-y-2 rounded-lg border border-gray-700 bg-gray-800 p-4">
        {done && <p className="text-emerald-200">Your profile is public. Other members can now find you and message you. You can change this any time on <Link to="/profile" className="underline">your profile</Link>.</p>}
        <label className="flex flex-wrap items-center gap-2 text-sm text-gray-300">
          Which chart is you? Your profile and comparisons use it.
          <select className={field} value={current ?? ""} disabled={busy}
            onChange={async (e) => {
              const id = Number(e.target.value);
              if (!id) return;
              setBusy(true); setError("");
              try { await setMe(id); setChartId(String(id)); }
              catch (err) { setError(err instanceof Error ? err.message : "Couldn't save that."); }
              finally { setBusy(false); }
            }}>
            {!current && <option value="">Choose…</option>}
            {charts.map((c) => <option key={c.event_id} value={c.event_id}>{c.label}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      </div>
    );
  }

  async function makePublic(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (!name.trim()) { setError("Add a display name first."); return; }
    if (!chartId) { setError("Choose your birth chart first."); return; }
    setBusy(true); setError("");
    try {
      await apiFetch("/profile", {
        method: "PUT",
        body: { displayName: name.trim(), bio: profile.bio, lookingFor: profile.lookingFor, chartEventId: Number(chartId), isPublic: true },
      });
      await setMe(Number(chartId)).catch(() => {});
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't make your profile public.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={makePublic} className="space-y-3 rounded-lg border border-amber-600 bg-amber-900/30 p-4">
      <p className="font-semibold text-amber-100">Your profile is private, so other members can't find or message you.</p>
      <p className="text-sm text-amber-100/80">
        Making it public shows your display name, photo, bio, what you're looking for and your birth chart, including birth date, time and place.
      </p>
      <div className="flex flex-wrap gap-2">
        <input className={`${field} min-w-0 flex-1`} placeholder="Display name" aria-label="Display name"
          value={name} maxLength={80} onChange={(e) => setName(e.target.value)} disabled={busy} />
        <select className={field} aria-label="Your birth chart" value={chartId} onChange={(e) => setChartId(e.target.value)} disabled={busy}>
          <option value="">Which chart is you?</option>
          {charts.map((c) => <option key={c.event_id} value={c.event_id}>{c.label}</option>)}
        </select>
        <button type="submit" disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium hover:bg-indigo-500 disabled:opacity-50">
          {busy ? "Saving…" : "Make my profile public"}
        </button>
      </div>
      {charts.length === 0 && <p className="text-sm text-amber-100/80">Save your birth chart on the <Link to="/" className="underline">chat page</Link> first.</p>}
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </form>
  );
}

function Discover({ onMessage }: { onMessage: (p: MeetPerson) => void }) {
  const [people, setPeople] = useState<MeetPerson[] | null>(null);
  const [q, setQ] = useState("");
  const [lookingFor, setLookingFor] = useState("");
  const [sign, setSign] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const qs = new URLSearchParams();
        if (q.trim()) qs.set("q", q.trim());
        if (lookingFor) qs.set("lookingFor", lookingFor);
        if (sign) qs.set("sign", sign);
        setPeople(await apiFetch<MeetPerson[]>(`/meet/discover?${qs}`));
        setError("");
      } catch (e) { setError(e instanceof Error ? e.message : "Couldn't load people."); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, lookingFor, sign]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <input className={`${field} min-w-0 flex-1`} placeholder="Search names and bios" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className={field} value={lookingFor} onChange={(e) => setLookingFor(e.target.value)} aria-label="Looking for">
          <option value="">Anyone</option>
          {Object.entries(LOOKING_FOR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className={field} value={sign} onChange={(e) => setSign(e.target.value)} aria-label="Sign">
          <option value="">Any sign</option>
          {SIGNS.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}
      {people === null && !error && <p className="text-gray-400">Loading…</p>}
      {people?.length === 0 && <p className="text-gray-400">No one matches yet. Check back soon, or make your own profile public so others can find you.</p>}
      <ul className="space-y-3">
        {people?.map((p) => (
          <li key={p.userId} className="flex items-start gap-4 rounded-lg border border-gray-700 bg-gray-800 p-4">
            <Avatar url={p.photoUrl} label={p.displayName} size={56} />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-semibold">{p.displayName}{p.lookingFor && <span className="ml-2 rounded bg-indigo-900 px-2 py-0.5 text-xs font-normal text-indigo-200">{LOOKING_FOR[p.lookingFor]}</span>}</p>
              <p className="text-sm text-indigo-300">{signsLine(p.signs)}</p>
              {p.bio && <p className="whitespace-pre-wrap break-words text-sm text-gray-300">{p.bio}</p>}
            </div>
            <div className="flex flex-col gap-2">
              <button type="button" onClick={() => onMessage(p)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold hover:bg-indigo-700">Message</button>
              <Link to="/compare" className="text-center text-xs text-indigo-300 underline">Compare</Link>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Inbox({ onOpen }: { onOpen: (p: MeetPerson) => void }) {
  const [items, setItems] = useState<MeetConversation[] | null>(null);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState<{ userId: string; displayName: string }[]>([]);

  const load = useCallback(async () => {
    try {
      setItems(await apiFetch<MeetConversation[]>("/meet/conversations"));
      setBlocked(await apiFetch("/meet/blocks"));
      setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't load messages."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function unblock(id: string) {
    await apiFetch(`/meet/blocks/${id}`, { method: "DELETE" }).catch(() => {});
    void load();
  }

  return (
    <section className="space-y-4">
      {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}
      {items === null && !error && <p className="text-gray-400">Loading…</p>}
      {items?.length === 0 && <p className="text-gray-400">No messages yet. Find someone in Discover and say hello.</p>}
      <ul className="space-y-2">
        {items?.map((c) => (
          <li key={c.person.userId}>
            <button type="button" onClick={() => onOpen(c.person)}
              className="flex w-full items-center gap-4 rounded-lg border border-gray-700 bg-gray-800 p-3 text-left hover:bg-gray-700">
              <Avatar url={c.person.photoUrl} label={c.person.displayName} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.person.displayName}</span>
                <span className="block truncate text-sm text-gray-400">{c.lastMessage.fromMe ? "You: " : ""}{c.lastMessage.body}</span>
              </span>
              {c.unread > 0 && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs">{c.unread}</span>}
            </button>
          </li>
        ))}
      </ul>
      {blocked.length > 0 && (
        <details className="text-sm text-gray-400">
          <summary className="cursor-pointer">Blocked people ({blocked.length})</summary>
          <ul className="mt-2 space-y-1">
            {blocked.map((b) => (
              <li key={b.userId} className="flex items-center justify-between">
                {b.displayName}
                <button type="button" className="text-indigo-300 underline" onClick={() => void unblock(b.userId)}>Unblock</button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function Thread({ person, onBack }: { person: MeetPerson; onBack: () => void }) {
  const [messages, setMessages] = useState<MeetMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("harassment");
  const [note, setNote] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const lastId = useRef(0);

  const load = useCallback(async (initial: boolean) => {
    try {
      const res = await apiFetch<{ messages: MeetMessage[] }>(`/meet/messages/${person.userId}${initial ? "" : `?after=${lastId.current}`}`);
      if (initial) setMessages(res.messages);
      else if (res.messages.length) setMessages((m) => [...m, ...res.messages.filter((x) => !m.some((y) => y.id === x.id))]);
      const ids = res.messages.map((m) => m.id);
      if (ids.length) lastId.current = Math.max(lastId.current, ...ids);
    } catch (e) { if (initial) setError(e instanceof Error ? e.message : "Couldn't load this conversation."); }
  }, [person.userId]);

  useEffect(() => {
    void load(true);
    const t = setInterval(() => void load(false), 8000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true); setError("");
    try {
      const m = await apiFetch<MeetMessage>(`/meet/messages/${person.userId}`, { method: "POST", body: { body } });
      lastId.current = Math.max(lastId.current, m.id);
      setMessages((list) => [...list, m]);
      setText("");
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't send."); }
    finally { setSending(false); }
  }

  async function block() {
    if (!confirm(`Block ${person.displayName}? You won't see each other or be able to message.`)) return;
    await apiFetch(`/meet/blocks/${person.userId}`, { method: "POST" }).catch(() => {});
    onBack();
  }

  async function report() {
    const lastTheirs = [...messages].reverse().find((m) => !m.fromMe);
    try {
      await apiFetch("/meet/reports", { method: "POST", body: { userId: person.userId, reason, messageId: lastTheirs?.id } });
      setNote("Thanks, we'll review this. They've also been blocked for you.");
      setReporting(false);
      setTimeout(onBack, 1500);
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't send the report."); }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onBack} className="text-indigo-300 underline">← Back</button>
        <Avatar url={person.photoUrl} label={person.displayName} size={40} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{person.displayName}</p>
          <p className="text-xs text-indigo-300">{signsLine(person.signs)}</p>
        </div>
        <button type="button" onClick={() => setReporting((v) => !v)} className="text-sm text-gray-400 underline">Report</button>
        <button type="button" onClick={() => void block()} className="text-sm text-gray-400 underline">Block</button>
      </div>
      {reporting && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-700 bg-gray-800 p-3 text-sm">
          <select className={field} value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason">
            {Object.entries(REPORT_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button type="button" onClick={() => void report()} className="rounded-lg bg-red-700 px-3 py-2 font-semibold hover:bg-red-800">Send report</button>
        </div>
      )}
      {note && <p role="status" className="text-green-300">{note}</p>}
      <div className="h-[50vh] space-y-2 overflow-y-auto rounded-lg border border-gray-700 bg-gray-950 p-3" aria-live="polite">
        {messages.length === 0 && <p className="text-sm text-gray-500">Say hello to {person.displayName}.</p>}
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.fromMe ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm ${m.fromMe ? "bg-indigo-600" : "bg-gray-700"}`}>{m.body}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}
      <form onSubmit={send} className="flex gap-2">
        <textarea className={`${field} min-w-0 flex-1 resize-none`} rows={2} maxLength={2000} value={text} placeholder="Write a message"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(e); } }} aria-label="Message" />
        <button type="submit" disabled={sending || !text.trim()} className="rounded-lg bg-indigo-600 px-5 font-semibold hover:bg-indigo-700 disabled:opacity-50">Send</button>
      </form>
    </section>
  );
}
