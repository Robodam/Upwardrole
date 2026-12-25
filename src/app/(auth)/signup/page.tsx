"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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

export default function SignupPage() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [verificationSent, setVerificationSent] = React.useState(false);
  const [resendBusy, setResendBusy] = React.useState(false);
  const [resendNotice, setResendNotice] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  async function handleResend() {
    setResendBusy(true);
    setResendNotice(null);
    setError(null);
    try {
      const supabase = createClient();
      const { error: resendErr } = await supabase.auth.resend({
        type: "signup",
        email: email.trim().toLowerCase(),
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      if (resendErr) {
        setError(resendErr.message);
      } else {
        setResendNotice("Confirmation email resent. Check your inbox and spam/junk folder.");
      }
    } catch {
      setError("Could not resend confirmation email right now.");
    } finally {
      setResendBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResendNotice(null);

    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const callbackUrl = `${window.location.origin}/auth/callback?next=/onboarding`;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: callbackUrl,
        },
      });

      if (signUpError) {
        if (/already registered|already exists/i.test(signUpError.message)) {
          setError(
            "This email address is already registered. Please sign in or reset your password."
          );
        } else {
          setError(signUpError.message);
        }
        return;
      }

      // Supabase anti-enumeration: existing email returns empty `identities` array and sends no mail
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        setError(
          "This email address is already registered. Please sign in or reset your password."
        );
        return;
      }

      if (data.session) {
        await fetch("/api/v1/auth/session", { method: "POST" });
        router.push("/onboarding");
        router.refresh();
        return;
      }

      setEmail(normalizedEmail);
      setVerificationSent(true);
    } catch {
      setError("Could not create your account right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <Card className="border-ur-border/90 shadow-[0_12px_40px_rgba(23,37,31,0.06)]">
        <CardHeader className="pb-4">
          <CardTitle className="text-2xl">
            {verificationSent ? "Check your inbox" : "Create your workspace"}
          </CardTitle>
          <CardDescription>
            {verificationSent
              ? `We sent a confirmation link to ${email}. Open it to activate your account and begin onboarding.`
              : "Start free with Google, LinkedIn, GitHub, or your email address."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {verificationSent ? (
            <div className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[10px] border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}
              {resendNotice && (
                <div className="flex items-start gap-2 rounded-[10px] border border-ur-emerald/25 bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{resendNotice}</span>
                </div>
              )}
              <div className="flex items-start gap-2.5 rounded-[10px] border border-ur-emerald/25 bg-[var(--ur-emerald-bg)] p-3.5 text-sm text-ur-emerald-text">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Once verified, you will be guided through choosing your country,
                  target region, and optional CV upload. Also check your spam or junk folder.
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  disabled={resendBusy}
                  onClick={handleResend}
                >
                  {resendBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Resend verification email
                </Button>
                <Button variant="outline" className="w-full" asChild>
                  <Link href="/login">Return to sign in</Link>
                </Button>
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-[10px] border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <OAuthButtons mode="signup" nextPath="/onboarding" onError={setError} />

              <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
                <div className="space-y-1.5">
                  <label htmlFor="full-name" className="text-sm font-medium text-ur-ink">
                    Full name
                  </label>
                  <input
                    id="full-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Morgan"
                    className="h-11 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3.5 text-sm text-ur-ink placeholder:text-ur-slate transition-colors focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="signup-email" className="text-sm font-medium text-ur-ink">
                    Email address
                  </label>
                  <input
                    id="signup-email"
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
                  <label htmlFor="signup-password" className="text-sm font-medium text-ur-ink">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 8 characters"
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
                  Create account
                </Button>
              </form>
              <p className="pt-1 text-center text-sm text-ur-slate">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-ur-forest underline underline-offset-4 hover:text-ur-emerald-text"
                >
                  Sign in
                </Link>
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </AuthShell>
  );
}
