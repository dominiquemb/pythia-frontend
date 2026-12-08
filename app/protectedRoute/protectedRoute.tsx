import { useContext } from "react";
import { Outlet } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";

export const handle = { requiresSession: true };

export default function ProtectedRoute() {
  const { session, loading, recovery } = useContext(SessionContext);
  if (loading || recovery === "checking" || recovery === "ready") return null;
  return session ? <Outlet /> : null;
}
