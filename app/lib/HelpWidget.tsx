import { useContext, useEffect, useState, type FormEvent } from "react";
import { SessionContext } from "./SessionContext";
import { SUPPORT_EMAIL } from "./legal";

// Same approach as Neptune: the form is emailed to support through FormSubmit.
const FORM_ENDPOINT = `https://formsubmit.co/ajax/${SUPPORT_EMAIL}`;
const field = "mt-1 block w-full rounded-lg border border-gray-600 bg-gray-900 p-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500";

export function HelpWidget() {
  const { session } = useContext(SessionContext);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEmail((current) => current || session?.user.email || "");
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, session?.user.email]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !message.trim()) { setError("Email and your question are required."); return; }
    setBusy(true); setError("");
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          phone: phone.trim(),
          message: message.trim(),
          page: window.location.pathname,
          _subject: "Pythia Help Request",
          _replyto: email.trim(),
          _template: "table",
          _captcha: "false",
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || String(json?.success) !== "true") throw new Error(json?.message || "Couldn't send your message right now.");
      setSent(true);
      setMessage(""); setPhone("");
    } catch (err) {
      setError(`${err instanceof Error ? err.message : "Couldn't send your message."} You can also email ${SUPPORT_EMAIL}.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setSent(false); setError(""); }}
        className="fixed bottom-4 right-4 z-[25] rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-300">
        Help
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 px-4" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-labelledby="help-title"
            className="w-full max-w-md rounded-xl border border-gray-700 bg-gray-800 p-6 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 id="help-title" className="font-serif text-xl font-bold">Contact us</h2>
                <p className="mt-1 text-sm text-gray-300">Questions, problems or ideas? Send us a message and we'll get back to you soon.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded px-2 py-1 text-sm text-gray-400 hover:bg-gray-700 hover:text-white">Close</button>
            </div>

            {sent ? (
              <div className="space-y-4">
                <p role="status" className="rounded-lg border border-emerald-700 bg-emerald-900/40 p-3 text-emerald-100">Message sent. We'll get back to you soon.</p>
                <button type="button" onClick={() => setOpen(false)} className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-medium hover:bg-indigo-500">Done</button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <label className="block text-sm text-gray-300">Email
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} placeholder="you@example.com" disabled={busy} />
                </label>
                <label className="block text-sm text-gray-300">Phone number <span className="text-gray-500">(optional)</span>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} placeholder="+1 555 123 4567" disabled={busy} />
                </label>
                <label className="block text-sm text-gray-300">Question or issue
                  <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className={field} placeholder="How can we help?" maxLength={5000} disabled={busy} />
                </label>
                {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
                <button type="submit" disabled={busy} className="w-full rounded-lg bg-indigo-600 px-4 py-2 font-medium hover:bg-indigo-500 disabled:opacity-50">
                  {busy ? "Sending…" : "Send message"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
