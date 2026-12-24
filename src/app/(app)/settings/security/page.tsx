"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { UR_EASE } from "@/components/motion/motion-primitives";

interface SecurityStatus {
  mfaEnabled: boolean;
  preferredMethod: "totp" | "email" | null;
  methods: {
    totp: { enabled: boolean; factors: Array<{ id: string; friendlyName: string; createdAt: string }> };
    email: { enabled: boolean; emailMasked: string | null; emailVerified: boolean };
  };
  securityNotificationsEnabled: boolean;
  remainingRecoveryCodes: number;
  capabilities: { totp: boolean; email: boolean };
  auditEvents: Array<{
    id: string;
    event_type: string;
    channel: string | null;
    ip_hint: string | null;
    created_at: string;
  }>;
}

export default function SecuritySettingsPage() {
  const [status, setStatus] = React.useState<SecurityStatus | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const [totpSetup, setTotpSetup] = React.useState<{
    factorId: string;
    qrDataUrl: string;
    manualSecret: string;
  } | null>(null);
  const [totpCode, setTotpCode] = React.useState("");

  const [emailOtpSent, setEmailOtpSent] = React.useState(false);
  const [emailOtpCode, setEmailOtpCode] = React.useState("");

  const [recoveryCodes, setRecoveryCodes] = React.useState<string[] | null>(null);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);

  const loadStatus = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/security/status");
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not load security status.");
      setStatus(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load security status.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  function copyText(text: string, key: string) {
    navigator.clipboard.writeText(text).catch(() => null);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  async function startTotpEnroll() {
    setError(null);
    setNotice(null);
    setBusy("totp-enroll");
    try {
      const res = await fetch("/api/v1/security/totp/enroll", { method: "POST" });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not start authenticator setup.");
      setTotpSetup(json.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authenticator setup failed.");
    } finally {
      setBusy(null);
    }
  }

  async function verifyTotpSetup(e: React.FormEvent) {
    e.preventDefault();
    if (!totpSetup) return;
    setError(null);
    setBusy("totp-verify");
    try {
      const res = await fetch("/api/v1/security/totp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          factorId: totpSetup.factorId,
          code: totpCode.trim(),
          purpose: "setup",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Verification failed.");
      setTotpSetup(null);
      setTotpCode("");
      if (json.data.recoveryCodes) setRecoveryCodes(json.data.recoveryCodes);
      setNotice("Authenticator App MFA is now enabled.");
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(null);
    }
  }

  async function sendEmailOtp() {
    setError(null);
    setNotice(null);
    setBusy("email-send");
    try {
      const res = await fetch("/api/v1/security/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel: "email", purpose: "setup" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not send code.");
      setEmailOtpSent(true);
      setNotice(`Verification code sent to ${json.data.destinationMasked}. Expires in 10 minutes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send verification code.");
    } finally {
      setBusy(null);
    }
  }

  async function verifyEmailOtpSetup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("email-verify");
    try {
      const res = await fetch("/api/v1/security/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "email",
          purpose: "setup",
          code: emailOtpCode.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Verification failed.");
      setEmailOtpSent(false);
      setEmailOtpCode("");
      if (json.data.recoveryCodes) setRecoveryCodes(json.data.recoveryCodes);
      setNotice("Email MFA is now enabled.");
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setBusy(null);
    }
  }

  async function updatePref(payload: Record<string, unknown>, successMsg: string) {
    setError(null);
    setNotice(null);
    setBusy("pref");
    try {
      const res = await fetch("/api/v1/security/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not update setting.");
      setNotice(successMsg);
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(null);
    }
  }

  async function regenerateCodes() {
    if (
      !window.confirm(
        "Regenerating backup recovery codes will immediately invalidate all previous codes. Continue?"
      )
    ) {
      return;
    }
    setError(null);
    setBusy("regen");
    try {
      const res = await fetch("/api/v1/security/recovery-codes/regenerate", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not regenerate codes.");
      setRecoveryCodes(json.data.recoveryCodes);
      setNotice("New recovery codes generated. Previous codes are now invalid.");
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Regeneration failed.");
    } finally {
      setBusy(null);
    }
  }

  async function signOutOthers() {
    if (!window.confirm("Sign out all other browsers and devices using your account?")) return;
    setError(null);
    setBusy("signout-others");
    try {
      const res = await fetch("/api/v1/security/sessions/signout-others", {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not sign out other devices.");
      setNotice("All other active sessions have been signed out.");
      await loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(null);
    }
  }

  if (loading && !status) {
    return (
      <div className="space-y-4">
        <WorkspaceHeader
          badge="Security & MFA"
          title="Multi-Factor Authentication & account security"
          description="Protect your career profile, CVs, and billing settings with optional two-step verification."
        />
        <div className="h-64 animate-pulse rounded-2xl bg-ur-surface" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Security & MFA"
        title="Multi-Factor Authentication & account security"
        description="MFA is completely optional. Choose an authenticator app or email verification code to add extra protection."
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3.5 text-sm text-[var(--ur-rose-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-ur-emerald/30 bg-[var(--ur-emerald-bg)] p-3.5 text-sm text-ur-emerald-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* One-time Recovery Codes display */}
      <AnimatePresence>
        {recoveryCodes && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: UR_EASE }}
          >
            <Card className="border-ur-amber/50 bg-ur-amber-bg">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base text-[var(--ur-amber-text)]">
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  Save your backup recovery codes now
                </CardTitle>
                <CardDescription className="text-[var(--ur-amber-text)]/90">
                  These codes are shown only once and stored securely as cryptographic hashes.
                  Keep them somewhere safe in case you lose access to your MFA method.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {recoveryCodes.map((c) => (
                    <code
                      key={c}
                      className="rounded-lg border border-ur-border bg-ur-surface px-2.5 py-2 text-center font-mono text-xs font-semibold text-ur-ink"
                    >
                      {c}
                    </code>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copyText(recoveryCodes.join("\n"), "recovery")}
                  >
                    {copiedKey === "recovery" ? (
                      <Check className="h-3.5 w-3.5 text-ur-emerald" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === "recovery" ? "Copied" : "Copy all codes"}
                  </Button>
                  <Button size="sm" onClick={() => setRecoveryCodes(null)}>
                    I have saved these codes
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overall status banner */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle className="text-lg">
                Protection status: {status?.mfaEnabled ? "Enabled" : "Optional (off)"}
              </CardTitle>
              <Badge variant={status?.mfaEnabled ? "emerald" : "neutral"}>
                {status?.mfaEnabled ? "MFA Active" : "Not enabled"}
              </Badge>
            </div>
            <CardDescription className="mt-1">
              Authenticator applications (Google Authenticator, Microsoft Authenticator, Authy)
              generally provide stronger protection than email verification codes.
            </CardDescription>
          </div>
          {status?.mfaEnabled && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy !== null}
              onClick={() => {
                if (window.confirm("Disable all MFA methods on your account?")) {
                  updatePref({ action: "disable_all_mfa" }, "All MFA methods have been disabled.");
                }
              }}
              className="text-[var(--ur-rose-text)] hover:bg-ur-rose-bg"
            >
              Disable all MFA
            </Button>
          )}
        </CardHeader>
      </Card>

      {/* Method 1: Authenticator App (TOTP) */}
      <Card className={status?.methods.totp.enabled ? "border-ur-emerald/45" : ""}>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Method 1: Authenticator App (TOTP)
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="lime">Recommended</Badge>
              {status?.methods.totp.enabled && <Badge variant="emerald">Active</Badge>}
            </div>
          </div>
          <CardDescription>
            Works with Google Authenticator, Microsoft Authenticator, Authy, 1Password, and any
            TOTP-compatible app. Strongest protection against phishing attacks.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {status?.methods.totp.enabled ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3.5 text-sm">
              <span>
                Connected authenticator:{" "}
                <strong className="text-ur-ink">
                  {status.methods.totp.factors[0]?.friendlyName ?? "Authenticator App"}
                </strong>
              </span>
              <div className="flex flex-wrap gap-2">
                {status.preferredMethod !== "totp" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() =>
                      updatePref(
                        { action: "set_preferred_method", method: "totp" },
                        "Authenticator app set as preferred method."
                      )
                    }
                  >
                    Set as default
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy !== null}
                  onClick={() =>
                    updatePref(
                      { action: "disable_method", method: "totp" },
                      "Authenticator app MFA removed."
                    )
                  }
                >
                  Remove
                </Button>
              </div>
            </div>
          ) : totpSetup ? (
            <form onSubmit={verifyTotpSetup} className="space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={totpSetup.qrDataUrl}
                  alt="Authenticator QR code"
                  width={176}
                  height={176}
                  className="rounded-xl border border-ur-border bg-white p-2"
                />
                <div className="space-y-2 text-xs text-ur-slate">
                  <p className="font-semibold text-ur-ink">
                    1. Scan this QR code in your authenticator app
                  </p>
                  <p>Or enter this manual setup key:</p>
                  <div className="flex items-center gap-2">
                    <code className="rounded-lg border border-ur-border bg-ur-canvas px-2.5 py-1.5 font-mono text-xs text-ur-ink">
                      {totpSetup.manualSecret}
                    </code>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => copyText(totpSetup.manualSecret, "totp")}
                      aria-label="Copy setup key"
                    >
                      {copiedKey === "totp" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 font-mono text-sm tracking-widest sm:w-52"
                />
                <Button type="submit" disabled={busy !== null}>
                  {busy === "totp-verify" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Confirm &amp; enable
                </Button>
                <Button type="button" variant="ghost" onClick={() => setTotpSetup(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <Button onClick={startTotpEnroll} disabled={busy !== null}>
              {busy === "totp-enroll" && <Loader2 className="h-4 w-4 animate-spin" />}
              Set up Authenticator App
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Method 2: Email Verification OTP */}
      <Card className={status?.methods.email.enabled ? "border-ur-emerald/45" : ""}>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Method 2: Email Verification Code
            </CardTitle>
            {status?.methods.email.enabled && <Badge variant="emerald">Active</Badge>}
          </div>
          <CardDescription>
            Receive a time-limited 6-digit one-time code at{" "}
            <strong className="text-ur-ink">{status?.methods.email.emailMasked}</strong>.
            {!status?.capabilities.email && " Requires RESEND_API_KEY configuration."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {status?.methods.email.enabled ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3.5 text-sm">
              <span>Sending codes to {status.methods.email.emailMasked}</span>
              <div className="flex gap-2">
                {status.preferredMethod !== "email" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy !== null}
                    onClick={() =>
                      updatePref(
                        { action: "set_preferred_method", method: "email" },
                        "Email code set as preferred method."
                      )
                    }
                  >
                    Set as default
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy !== null}
                  onClick={() =>
                    updatePref({ action: "disable_method", method: "email" }, "Email MFA disabled.")
                  }
                >
                  Disable
                </Button>
              </div>
            </div>
          ) : emailOtpSent ? (
            <form onSubmit={verifyEmailOtpSetup} className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                inputMode="numeric"
                required
                value={emailOtpCode}
                onChange={(e) => setEmailOtpCode(e.target.value)}
                placeholder="6-digit email code"
                className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 font-mono text-sm tracking-widest sm:w-52"
              />
              <Button type="submit" disabled={busy !== null}>
                {busy === "email-verify" && <Loader2 className="h-4 w-4 animate-spin" />}
                Verify &amp; enable
              </Button>
              <Button type="button" variant="outline" onClick={sendEmailOtp} disabled={busy !== null}>
                Resend
              </Button>
            </form>
          ) : (
            <Button
              variant="outline"
              disabled={busy !== null || !status?.capabilities.email}
              onClick={sendEmailOtp}
            >
              {busy === "email-send" && <Loader2 className="h-4 w-4 animate-spin" />}
              Send verification code to enable
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Recovery Codes & Sessions */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <KeyRound className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Backup recovery codes
            </CardTitle>
            <CardDescription>
              {status?.remainingRecoveryCodes ?? 0} unused recovery codes remaining. Codes are
              stored exclusively as one-way SHA-256 hashes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="outline"
              size="sm"
              disabled={busy !== null || !status?.mfaEnabled}
              onClick={regenerateCodes}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Regenerate recovery codes
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <LogOut className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Active sessions &amp; alerts
            </CardTitle>
            <CardDescription>
              Revoke all other signed-in devices and control email security notifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-ur-ink">
              <input
                type="checkbox"
                checked={Boolean(status?.securityNotificationsEnabled)}
                onChange={(e) =>
                  updatePref(
                    { action: "toggle_notifications", enabled: e.target.checked },
                    "Security email notification preference updated."
                  )
                }
                className="h-4 w-4 accent-ur-forest"
              />
              Email me when MFA or security settings change
            </label>
            <Button variant="outline" size="sm" disabled={busy !== null} onClick={signOutOthers}>
              Sign out other devices
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Security Audit Log */}
      {(status?.auditEvents?.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent security activity</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-ur-border p-0">
            {status!.auditEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 text-xs"
              >
                <span className="font-medium text-ur-ink">
                  {ev.event_type.replace(/_/g, " ")}
                  {ev.channel ? ` (${ev.channel.toUpperCase()})` : ""}
                </span>
                <span className="text-ur-slate">
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
