import { useContext, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { apiFetch } from "../lib/api";
import { SUPPORT_EMAIL } from "../lib/legal";

export const handle = { requiresSession: true };

export function meta() {
  return [{ title: "Pythia Plus" }];
}

type PlusStatus = {
  isPlus: boolean;
  sources: string[];
  onSale: boolean;
  subscription: { status: string; renews: boolean; periodEnd: string } | null;
};

const longDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

export default function PlusPage() {
  const { session } = useContext(SessionContext);
  const userId = session?.user.id || "";
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<PlusStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const sessionId = params.get("session_id");
      try {
        if (sessionId) {
          const { isPlus } = await apiFetch<{ isPlus: boolean }>("/plus/confirm", { method: "POST", body: { sessionId } });
          setWelcome(isPlus);
          setParams({}, { replace: true });
        }
      } catch {
        setError(`We couldn't confirm your payment yet. If you were charged, Plus should start within a few minutes. If it doesn't, email ${SUPPORT_EMAIL}.`);
      }
      try {
        setStatus(await apiFetch<PlusStatus>("/plus"));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't load Pythia Plus.");
      }
    })();
    // Runs once per sign-in; the checkout id is read on arrival only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function open(path: string) {
    setBusy(true); setError("");
    try {
      const { url } = await apiFetch<{ url: string }>(path, { method: "POST" });
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  const button = "w-full rounded-lg bg-indigo-600 px-6 py-3 font-bold transition-colors hover:bg-indigo-700 disabled:opacity-50";
  const sub = status?.subscription;

  return (
    <main className="min-h-screen bg-gray-900 p-4 font-sans text-white sm:p-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <nav><Link to="/" className="text-indigo-300 underline">← Back to Pythia</Link></nav>
        <section className="space-y-5 rounded-xl bg-gray-800 p-6 shadow-2xl shadow-indigo-900/50 sm:p-8">
          <header>
            <h1 className="font-serif text-3xl font-bold">Pythia Plus</h1>
            <p className="mt-2 text-gray-300">200 chats a month, your Yearly Horoscope for 2027 and your zodiacal releasing reports, all from your own chart.</p>
          </header>

          {welcome && <p role="status" className="rounded-lg bg-emerald-900/40 p-3 text-emerald-100">Welcome to Pythia Plus! <Link to="/horoscopes" className="underline">Get your Yearly Horoscope</Link> or <Link to="/releasing" className="underline">make a releasing report</Link>.</p>}

          <ul className="list-disc space-y-2 pl-6 text-gray-200">
            <li>200 chats with Pythia every month, instead of 20</li>
            <li>Your Yearly Horoscope for 2027: love, work, money and wellbeing, then every month, with your own key dates</li>
            <li>The chapters of your life from the Lots of Spirit and Fortune, with real start and end dates</li>
            <li>Your peak periods and “loosing of the bond” turning points</li>
            <li>Detailed reports with a timeline for any dates you choose, from a few weeks to a whole life</li>
          </ul>
          <p className="text-sm text-gray-400">The horoscope and reports need a saved chart with an accurate birth time. Everything else in Pythia stays free, including 20 chats a month.</p>

          {!status && !error && <p role="status" className="text-gray-300">Loading…</p>}

          {status?.isPlus && (
            <div className="space-y-4 rounded-lg border border-gray-700 p-4">
              <p className="font-semibold">You have Pythia Plus.</p>
              <Link to="/horoscopes" className="block text-indigo-300 underline">Open your Yearly Horoscope</Link>
              <Link to="/releasing" className="block text-indigo-300 underline">Open zodiacal releasing</Link>
              {sub && (
                <p className="text-gray-300">
                  {sub.status === "past_due"
                    ? "Your last payment didn't go through. Please update your card to keep Plus."
                    : sub.renews ? `Renews on ${longDate(sub.periodEnd)} for $6.99.` : `Cancelled. You keep Plus until ${longDate(sub.periodEnd)}.`}
                </p>
              )}
              {status.sources.includes("stripe") && (
                <button type="button" className={button} disabled={busy} onClick={() => open("/plus/portal")}>
                  {busy ? "Opening…" : "Manage or cancel subscription"}
                </button>
              )}
            </div>
          )}

          {status && !status.isPlus && status.onSale && (
            <div className="space-y-3">
              <p><span className="text-3xl font-bold">$6.99</span> <span className="text-gray-300">a month</span></p>
              <button type="button" className={button} disabled={busy} onClick={() => open("/plus/checkout")}>
                {busy ? "Opening checkout…" : "Get Pythia Plus"}
              </button>
              <p className="text-sm text-gray-400">
                Renews automatically every month until you cancel. Cancel any time on this page and keep Plus until the
                end of the month you paid for. Payment is handled by Stripe. For entertainment and self-reflection.{" "}
                <Link to="/privacy" className="underline">Privacy policy</Link>
              </p>
            </div>
          )}

          {status && !status.isPlus && !status.onSale && <p className="rounded-lg bg-gray-900 p-4 text-gray-300">Pythia Plus isn’t on sale yet. Check back soon.</p>}

          {error && <p role="alert" className="rounded-lg bg-red-900/50 p-3 text-red-200">{error}</p>}
        </section>
      </div>
    </main>
  );
}
