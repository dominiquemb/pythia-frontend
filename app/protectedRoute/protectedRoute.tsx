import { useContext } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { SessionContext } from "../lib/SessionContext";

export default function ProtectedRoute() {
  const { session, loading, recovery } = useContext(SessionContext);
  if (loading || recovery === "checking" || recovery === "ready") return null;
  return session ? <Outlet /> : <Navigate to="/home" replace />;
}
