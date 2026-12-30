import { createFileRoute, Navigate } from "@tanstack/react-router";
import type { User } from "firebase/auth";
import { useEffect, useState } from "react";
import { signInWithGoogle, subscribeAuthState } from "@/lib/firebase";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return subscribeAuthState((u) => {
      setUser(u);
      setReady(true);
    });
  }, []);

  if (!ready) return null;
  if (user) return <Navigate to="/" />;

  const handleLogin = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-4 text-center">
      <h1 className="font-display text-3xl font-bold text-ivory">Baazi Card Club</h1>
      <p className="text-sm text-muted">
        Sign in with Google to save your Court Piece & UNO match stats across sessions.
      </p>
      {error ? <p className="text-xs text-crimson">{error}</p> : null}
      <button
        type="button"
        disabled={busy}
        onClick={handleLogin}
        className="rounded-xl bg-white px-6 py-3 text-sm font-semibold text-stone-900 shadow hover:bg-stone-100 disabled:opacity-60"
      >
        {busy ? "Signing in..." : "Continue with Google"}
      </button>
    </main>
  );
}
