import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ThemeSupa } from "@supabase/auth-ui-shared";
import { supabase } from "../lib/supabaseClient";

export default function Login() {
  const [Auth, setAuth] = useState<typeof import("@supabase/auth-ui-react").Auth | null>(null);
  const [signUp, setSignUp] = useState(false);

  useEffect(() => {
    import("@supabase/auth-ui-react").then(({ Auth }) => setAuth(() => Auth));
  }, []);

  if (!Auth) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow-md">
        <Auth
          key={String(signUp)}
          supabaseClient={supabase}
          appearance={{ theme: ThemeSupa }}
          providers={["github"]}
          view={signUp ? "sign_up" : "sign_in"}
          showLinks={false}
        />
        <div className="mt-4 flex flex-wrap gap-3 text-sm text-indigo-700">
          {!signUp && <Link className="underline" to="/forgot-password">Forgot your password?</Link>}
          <button type="button" className="underline" onClick={() => setSignUp(!signUp)}>
            {signUp ? "Sign in" : "Create an account"}
          </button>
        </div>
      </div>
    </div>
  );
}
