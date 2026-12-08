import { useContext, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { Avatar } from "../lib/ChartExtras";
import { apiFetch, LOOKING_FOR, signsLine, type Profile, type SavedEvent } from "../lib/api";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Your profile · Pythia" }];
}

export default function ProfilePage() {
  const { session } = useContext(SessionContext);
  const userId = session?.user.id || "";

  const [events, setEvents] = useState<SavedEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [lookingFor, setLookingFor] = useState("");
  const [chartEventId, setChartEventId] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [signs, setSigns] = useState<Profile["signs"] | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId) return;
    (async () => {
      try {
        const [ev, profile] = await Promise.all([
          apiFetch<SavedEvent[]>(`/events/${userId}`),
          apiFetch<Profile>("/profile"),
        ]);
        setEvents(ev.map(({ event_id, label, photo_url }) => ({ event_id: Number(event_id), label, photo_url })));
        setDisplayName(profile.displayName || "");
        setBio(profile.bio || "");
        setLookingFor(profile.lookingFor || "");
        setChartEventId(profile.chartEventId ? String(profile.chartEventId) : "");
        setIsPublic(profile.isPublic);
        setSigns(profile.chartEventId ? profile.signs : null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't load your profile.");
      } finally {
        setLoaded(true);
      }
    })();
  }, [userId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setMessage(""); setError("");
    try {
      await apiFetch("/profile", {
        method: "PUT",
        body: {
          displayName, bio, lookingFor: lookingFor || null,
          chartEventId: chartEventId ? Number(chartEventId) : null, isPublic,
        },
      });
      const fresh = await apiFetch<Profile>("/profile");
      setSigns(fresh.chartEventId ? fresh.signs : null);
      setMessage(isPublic ? "Saved. Your profile is public." : "Saved. Your profile is private.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save your profile.");
    } finally {
      setSaving(false);
    }
  }

  const field = "w-full rounded-lg border border-gray-600 bg-gray-900 p-3 text-white focus:ring-2 focus:ring-indigo-500";

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <nav className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-indigo-300 underline">← Back to Pythia</Link>
          <Link to="/compare" className="text-indigo-300 underline">Compare charts</Link>
        </nav>

        <form onSubmit={save} className="space-y-5 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8">
          <header>
            <h1 className="font-serif text-3xl font-bold">Your profile</h1>
            <p className="mt-2 text-gray-300">Choose which saved chart is you, so you can compare yourself with others.</p>
          </header>

          {!loaded && <p role="status" className="text-gray-300">Loading…</p>}

          <label className="block space-y-1" htmlFor="profile-chart">
            <span className="text-sm text-gray-300">Your birth chart</span>
            <select id="profile-chart" className={field} value={chartEventId} onChange={(e) => setChartEventId(e.target.value)} disabled={saving}>
              <option value="">Not set</option>
              {events.map((ev) => <option key={ev.event_id} value={ev.event_id}>{ev.label}</option>)}
            </select>
            {!events.length && loaded && (
              <span className="block text-sm text-amber-300">
                Save your own birth chart on the <Link to="/" className="underline">main page</Link> first.
              </span>
            )}
            {chartEventId && (() => {
              const ev = events.find((e) => String(e.event_id) === chartEventId);
              return ev ? (
                <span className="flex items-center gap-3 pt-2">
                  <Avatar url={ev.photo_url} label={displayName || ev.label} size={56} />
                  <span className="text-sm text-gray-300">
                    {ev.photo_url ? "Your profile photo." : "No photo yet."} Add or change it by clicking the circle next to this chart on the main page.
                  </span>
                </span>
              ) : null;
            })()}
            {signs && <span className="block text-sm text-indigo-200">{signsLine(signs)}</span>}
          </label>

          <label className="block space-y-1" htmlFor="profile-name">
            <span className="text-sm text-gray-300">Display name</span>
            <input id="profile-name" className={field} maxLength={80} value={displayName}
              onChange={(e) => setDisplayName(e.target.value)} disabled={saving} placeholder="How others see you" />
          </label>

          <label className="block space-y-1" htmlFor="profile-bio">
            <span className="text-sm text-gray-300">About you <span className="text-gray-500">(optional)</span></span>
            <textarea id="profile-bio" className={field} maxLength={500} rows={3} value={bio}
              onChange={(e) => setBio(e.target.value)} disabled={saving} />
          </label>

          <label className="block space-y-1" htmlFor="profile-looking">
            <span className="text-sm text-gray-300">Looking for</span>
            <select id="profile-looking" className={field} value={lookingFor} onChange={(e) => setLookingFor(e.target.value)} disabled={saving}>
              <option value="">Prefer not to say</option>
              {Object.entries(LOOKING_FOR).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>

          <div className="space-y-2 rounded-lg border border-gray-700 p-4">
            <label className="flex items-start gap-3" htmlFor="profile-public">
              <input id="profile-public" type="checkbox" className="mt-1 h-5 w-5" checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)} disabled={saving} />
              <span>
                <span className="font-semibold">Make my profile public</span>
                <span className="block text-sm text-gray-300">
                  Other Pythia members can see your name, bio and full birth chart — including your birth date, time
                  and place — and compare their charts with yours. Comparisons send your chart to Google Gemini. You
                  can turn this off at any time.
                </span>
              </span>
            </label>
          </div>

          {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}
          {message && <p role="status" className="rounded-lg bg-emerald-900/40 p-3 text-emerald-100">{message}</p>}

          <button type="submit" disabled={saving || !loaded}
            className="w-full rounded-lg bg-indigo-600 px-6 py-3 font-bold transition-colors hover:bg-indigo-700 disabled:opacity-50">
            {saving ? "Saving…" : "Save profile"}
          </button>
        </form>
      </div>
    </main>
  );
}
