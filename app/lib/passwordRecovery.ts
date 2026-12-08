import type { Session } from "@supabase/supabase-js";

export const recoveryPath = "/reset-password";
const storageKey = "pythia.passwordRecovery";
type RecoveryLink =
  | { kind: "tokens"; access: string; refresh: string }
  | { kind: "otp"; tokenHash: string }
  | { kind: "code"; code: string }
  | { kind: "invalid" };

export function parseRecoveryLink(href: string): RecoveryLink | null {
  const url = new URL(href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const read = (key: string) => fragment.get(key) ?? url.searchParams.get(key);
  const type = read("type");
  const errorCode = read("error_code");
  if (type !== "recovery" && url.pathname !== recoveryPath && errorCode !== "otp_expired") return null;
  if (read("error") || read("error_description") || errorCode) return { kind: "invalid" };
  if (type && type !== "recovery") return null;
  const access = read("access_token");
  const refresh = read("refresh_token");
  const tokenHash = read("token_hash");
  const code = read("code");
  if (access && refresh) return { kind: "tokens", access, refresh };
  if (tokenHash) return { kind: "otp", tokenHash };
  if (code) return { kind: "code", code };
  return type === "recovery" ? { kind: "invalid" } : null;
}

function sessionId(session: Session | null) {
  try {
    const payload = session?.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    if (!payload) return null;
    const { session_id } = JSON.parse(atob(payload));
    return typeof session_id === "string" && session_id ? session_id : null;
  } catch {
    return null;
  }
}

export function sameRecoverySession(first: Session | null, second: Session | null) {
  if (!first || !second) return false;
  const id = sessionId(first);
  return id ? id === sessionId(second) : first.access_token === second.access_token;
}

export function rememberRecovery(session: Session | null) {
  try {
    const id = sessionId(session);
    if (id) window.sessionStorage.setItem(storageKey, id);
    else window.sessionStorage.removeItem(storageKey);
  } catch {
    // Recovery can still finish with the in-memory session if storage is unavailable.
  }
}

export function isRememberedRecovery(session: Session | null) {
  try {
    const id = sessionId(session);
    return !!id && id === window.sessionStorage.getItem(storageKey);
  } catch {
    return false;
  }
}
