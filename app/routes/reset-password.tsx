import { useContext, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";
import { supabase } from "../lib/supabaseClient";

export default function ResetPassword() {
  const { recovery, loading, completeRecovery } = useContext(SessionContext);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (recovery !== "ready" || updating || success) return;
    if (password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }

    setUpdating(true);
    setError("");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setSuccess(true);
      completeRecovery();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not update your password. Try again.");
    } finally {
      setUpdating(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-900 p-4 text-white">
      <section className="w-full max-w-md space-y-5 rounded-xl bg-gray-800 p-8">
        <h1 className="font-serif text-3xl font-bold">Set a new password</h1>
        {success ? (
          <>
            <p role="status" className="text-green-200">Your password has been updated.</p>
            <Link to="/" className="text-indigo-300 underline">Continue to Pythia</Link>
          </>
        ) : recovery === "checking" || loading ? (
          <p role="status" className="text-gray-200">Checking your reset link…</p>
        ) : recovery === "ready" ? (
          <form onSubmit={update} className="space-y-4">
            <label htmlFor="new-password" className="block">New password</label>
            <input id="new-password" type="password" autoComplete="new-password" minLength={6} required
              value={password} onChange={(event) => setPassword(event.target.value)} disabled={updating}
              className="w-full rounded-lg border border-gray-600 bg-gray-700 p-3" />
            <label htmlFor="confirm-password" className="block">Confirm new password</label>
            <input id="confirm-password" type="password" autoComplete="new-password" minLength={6} required
              value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={updating}
              className="w-full rounded-lg border border-gray-600 bg-gray-700 p-3" />
            {error && <p role="alert" className="text-red-200">{error}</p>}
            <button type="submit" disabled={updating} className="w-full rounded-lg bg-indigo-600 p-3 font-semibold disabled:opacity-50">
              {updating ? "Updating…" : "Update password"}
            </button>
          </form>
        ) : (
          <>
            <p role="alert" className="text-red-200">This reset link is invalid or has expired.</p>
            <Link to="/forgot-password" className="text-indigo-300 underline">Request a new reset link</Link>
          </>
        )}
      </section>
    </main>
  );
}
