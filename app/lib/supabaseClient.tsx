import { createClient, type Session } from "@supabase/supabase-js";
import { parseRecoveryLink } from "./passwordRecovery";

export const initialRecoveryLink =
  typeof window === "undefined" ? null : parseRecoveryLink(window.location.href);

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL!,
  import.meta.env.VITE_SUPABASE_ANON_KEY!,
  { auth: { detectSessionInUrl: !initialRecoveryLink } },
);

// Exchange the link once, including when React mounts its effects again in development.
let recoveryExchange: Promise<Session | null> | undefined;
export function exchangeRecoveryLink() {
  if (!recoveryExchange) {
    recoveryExchange = (async () => {
      const link = initialRecoveryLink;
      if (!link || link.kind === "invalid") return null;
      const result =
        link.kind === "tokens"
          ? await supabase.auth.setSession({ access_token: link.access, refresh_token: link.refresh })
          : link.kind === "otp"
            ? await supabase.auth.verifyOtp({ type: "recovery", token_hash: link.tokenHash })
            : await supabase.auth.exchangeCodeForSession(link.code);
      if (result.error) return null;
      return result.data.session;
    })();
  }
  return recoveryExchange;
}
