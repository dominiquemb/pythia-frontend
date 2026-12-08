import { useContext, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { recoveryPath } from "./passwordRecovery";
import { SessionContext } from "./SessionContext";
import { initialRecoveryLink } from "./supabaseClient";

export function AuthRedirector() {
  const { session, loading, recovery } = useContext(SessionContext);
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const routedInitialLink = useRef(false);

  useEffect(() => {
    const initialLink = initialRecoveryLink && !routedInitialLink.current;
    if (initialLink && loading) return;
    if (initialLink || recovery === "checking" || recovery === "ready") {
      routedInitialLink.current = true;
      if (pathname !== recoveryPath || search || hash) navigate(recoveryPath, { replace: true });
      return;
    }
    if (!loading && session && (pathname === "/login" || pathname === "/home")) {
      navigate("/", { replace: true });
    }
  }, [session, loading, recovery, navigate, pathname, search, hash]);

  return null;
}
