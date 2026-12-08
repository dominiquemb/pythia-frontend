import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { recoveryPath } from "../lib/passwordRecovery";
import { supabase } from "../lib/supabaseClient";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || sent) return;
    setSending(true);
    setError("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: new URL(recoveryPath, window.location.origin).href,
      });
      if (error) throw error;
      setSent(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not send the reset link. Try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-900 p-4 text-white">
      <section className="w-full max-w-md space-y-5 rounded-xl bg-gray-800 p-8">
        <h1 className="font-serif text-3xl font-bold">Reset your password</h1>
        {sent ? (
          <p role="status" className="text-gray-200">If that email has a Pythia account, you’ll receive a link to set a new password.</p>
        ) : (
          <form onSubmit={send} className="space-y-4">
            <label htmlFor="recovery-email" className="block">Email address</label>
            <input id="recovery-email" type="email" autoComplete="email" required value={email}
              onChange={(event) => setEmail(event.target.value)} disabled={sending}
              className="w-full rounded-lg border border-gray-600 bg-gray-700 p-3" />
            {error && <p role="alert" className="text-red-200">{error}</p>}
            <button type="submit" disabled={sending} className="w-full rounded-lg bg-indigo-600 p-3 font-semibold disabled:opacity-50">
              {sending ? "Sending…" : "Send reset link"}
            </button>
          </form>
        )}
        <Link to="/login" className="block text-indigo-300 underline">Back to sign in</Link>
      </section>
    </main>
  );
}
