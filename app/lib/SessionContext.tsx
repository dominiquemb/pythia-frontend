import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { exchangeRecoveryLink, initialRecoveryLink, supabase } from "./supabaseClient";
import { isRememberedRecovery, rememberRecovery, sameRecoverySession } from "./passwordRecovery";

type RecoveryState = "checking" | "ready" | "invalid" | null;
type SessionState = {
  session: Session | null;
  loading: boolean;
  recovery: RecoveryState;
  completeRecovery: () => void;
};

export const SessionContext = createContext<SessionState>({
  session: null,
  loading: true,
  recovery: null,
  completeRecovery: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState<RecoveryState>(initialRecoveryLink ? "checking" : null);
  const recoverySession = useRef<Session | null>(null);

  const completeRecovery = useCallback(() => {
    recoverySession.current = null;
    rememberRecovery(null);
    setRecovery(null);
  }, []);

  useEffect(() => {
    let active = true;
    const beginRecovery = (next: Session) => {
      recoverySession.current = next;
      rememberRecovery(next);
      setRecovery("ready");
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      setSession(next);
      if (event === "PASSWORD_RECOVERY" && next) beginRecovery(next);
      else if (event === "SIGNED_OUT" ||
        (recoverySession.current && !sameRecoverySession(recoverySession.current, next))) {
        completeRecovery();
      }
    });

    void (async () => {
      try {
        if (initialRecoveryLink) {
          rememberRecovery(null);
          const recovered = await exchangeRecoveryLink();
          if (!active) return;
          if (recovered) {
            setSession(recovered);
            beginRecovery(recovered);
          } else {
            setRecovery("invalid");
          }
        } else {
          const { data } = await supabase.auth.getSession();
          if (!active) return;
          setSession(data.session);
          if (data.session && isRememberedRecovery(data.session)) beginRecovery(data.session);
        }
      } catch {
        if (active && initialRecoveryLink) setRecovery("invalid");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [completeRecovery]);

  return (
    <SessionContext.Provider value={{ session, loading, recovery, completeRecovery }}>
      {children}
    </SessionContext.Provider>
  );
}
