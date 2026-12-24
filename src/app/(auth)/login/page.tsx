"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { OAuthButtons } from "@/components/auth/oauth-buttons";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");
  const safeNext =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/overview";
  const callbackError = searchParams.get("error");
  const reason = searchParams.get("reason");

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(
    reason === "signed_out" ? "You have been signed out securely." : null
  );
  const [error, setError] = React.useState<string | null>(
    callbackError === "auth_callback_failed"
      ? "That sign-in or recovery link could not be completed. Please try again."
      : reason === "session_expired"
        ? "Your session expired due to inactivity. Please sign in again."
        : null
  );
  const [loading, setLoading] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      // Check MFA enforcement & issue server-managed HttpOnly 10-min session cookie
      const sessionRes = await fetch("/api/v1/auth/session", { method: "POST" });
      const sessionJson = await sessionRes.json().catch(() => null);
      if (!sessionRes.ok) {
        setError(
          sessionJson?.error?.message ??
            "Could not initialize your session. Please try again."
        );
        return;
      }

      if (sessionJson?.data?.mfaRequired) {
        router.push(`/mfa-verify?next=${encodeURIComponent(safeNext)}`);
        router.refresh();
        return;
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="border-ur-border/90 shadow-[0_12px_40px_rgba(23,37,31,0.06)]">
      <CardHeader className="pb-4">
        <CardTitle className="text-2xl">Welcome back</CardTitle>
        <CardDescription>
          Sign in to continue your Career Profile, tailored applications, and interview prep.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {notice && (
          <div className="flex items-start gap-2 rounded-[10px] border border-ur-emerald/25 bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[10px] border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <OAuthButtons mode="signin" nextPath={safeNext} onError={setError} />

        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium text-ur-ink">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-11 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3.5 text-sm text-ur-ink placeholder:text-ur-slate transition-colors focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-sm font-medium text-ur-ink">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-ur-emerald-text hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-11 w-full rounded-[10px] border border-ur-border bg-ur-canvas pr-10 pl-3.5 text-sm text-ur-ink placeholder:text-ur-slate transition-colors focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-ur-slate hover:text-ur-ink"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Sign in
          </Button>
        </form>

        <p className="pt-1 text-center text-sm text-ur-slate">
          New to UpwardRole?{" "}
          <Link
            href="/signup"
            className="font-semibold text-ur-forest underline underline-offset-4 hover:text-ur-emerald-text"
          >
            Create an account
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <AuthShell>
      <React.Suspense
        fallback={<div className="h-[460px] w-full animate-pulse rounded-2xl bg-ur-surface" />}
      >
        <LoginForm />
      </React.Suspense>
    </AuthShell>
  );
}
