"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface SecurityStatus {
  mfaEnabled: boolean;
  preferredMethod: "totp" | "email" | null;
  sessionVerified: boolean;
  methods: {
    totp: { enabled: boolean };
    email: { enabled: boolean; emailMasked: string | null };
  };
  remainingRecoveryCodes: number;
}

type VerifyTab = "totp" | "email" | "recovery";

function MfaVerifyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextRaw = searchParams.get("next") ?? "/overview";
  const safeNext =
    nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/overview";

  const [status, setStatus] = React.useState<SecurityStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState<VerifyTab>("totp");
  const [code, setCode] = React.useState("");
  const [otpSent, setOtpSent] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [info, setInfo] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/v1/security/status")
      .then(async (res) => {
        if (res.status === 401) {
          router.replace("/login");
          return;
        }
        const json = await res.json();
        const data = json.data as SecurityStatus;
        setStatus(data);
        if (!data.mfaEnabled || data.sessionVerified) {
          router.replace(safeNext);
          return;
        }
        if (data.preferredMethod) setTab(data.preferredMethod);
        else if (data.methods.totp.enabled) setTab("totp");
        else if (data.methods.email.enabled) setTab("email");
        else setTab("recovery");
      })
      .catch(() => setError("Could not load verification options."))
      .finally(() => setLoading(false));
  }, [router, safeNext]);

  async function sendEmailOtp() {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/security/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "email", purpose: "login" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not send code.");
      setOtpSent(true);
      setInfo(`A 6-digit code was sent to ${json.data.destinationMasked}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint =
        tab === "totp"
          ? "/api/v1/security/totp/verify"
          : tab === "recovery"
            ? "/api/v1/security/recovery-codes/verify"
            : "/api/v1/security/otp/verify";

      const payload =
        tab === "totp"
          ? { code: code.trim(), purpose: "login" }
          : tab === "recovery"
            ? { code: code.trim() }
            : { channel: tab, purpose: "login", code: code.trim() };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Verification failed.");

      router.replace(safeNext);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <Card className="p-8 text-center">
        <Loader2 className="mx-auto h-6 w-6 animate-spin text-ur-emerald" aria-hidden="true" />
        <p className="mt-2 text-sm text-ur-slate">Checking your security settings...</p>
      </Card>
    );
  }

  const tabs: Array<{ id: VerifyTab; label: string; icon: React.ElementType; show: boolean }> = [
    { id: "totp", label: "Authenticator", icon: ShieldCheck, show: Boolean(status?.methods.totp.enabled) },
    { id: "email", label: "Email code", icon: Mail, show: Boolean(status?.methods.email.enabled) },
    { id: "recovery", label: "Recovery code", icon: KeyRound, show: true },
  ];

  return (
    <Card className="border-ur-border/90 shadow-[0_12px_40px_rgba(23,37,31,0.06)]">
      <CardHeader className="pb-4">
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <CardTitle className="text-2xl">Two-step verification</CardTitle>
        <CardDescription>
          Confirm your identity to finish signing in to your UpwardRole workspace.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {tabs
            .filter((t) => t.show)
            .map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setCode("");
                    setError(null);
                    setInfo(null);
                    setOtpSent(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    tab === t.id
                      ? "border-ur-forest bg-ur-forest text-white dark:text-[#08130e]"
                      : "border-ur-border bg-ur-canvas text-ur-slate hover:text-ur-ink"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-[10px] border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
        {info && (
          <p className="rounded-[10px] border border-ur-emerald/25 bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
            {info}
          </p>
        )}

        {tab === "email" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={busy}
            onClick={sendEmailOtp}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {otpSent
              ? "Resend verification code"
              : `Send code to ${status?.methods.email.emailMasked}`}
          </Button>
        )}

        <form onSubmit={handleVerify} className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="mfa-code" className="text-sm font-medium text-ur-ink">
              {tab === "recovery" ? "Backup recovery code" : "6-digit verification code"}
            </label>
            <input
              id="mfa-code"
              type="text"
              inputMode={tab === "recovery" ? "text" : "numeric"}
              autoComplete="one-time-code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={tab === "recovery" ? "XXXX-XXXX" : "123456"}
              className="h-11 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3.5 text-center font-mono text-base tracking-widest text-ur-ink focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
            />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !code.trim()}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Verify and continue
          </Button>
        </form>

        <div className="border-t border-ur-border pt-3 text-center">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await fetch("/api/v1/auth/logout", { method: "POST" });
              } finally {
                router.replace("/login?reason=signed_out");
                router.refresh();
              }
            }}
            className="text-xs font-medium text-ur-slate underline underline-offset-4 hover:text-ur-ink disabled:opacity-50"
          >
            Sign out and use a different account
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function MfaVerifyPage() {
  return (
    <AuthShell>
      <React.Suspense
        fallback={<div className="h-80 w-full animate-pulse rounded-2xl bg-ur-surface" />}
      >
        <MfaVerifyContent />
      </React.Suspense>
    </AuthShell>
  );
}
