"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Compass,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ProfileAvatarCard } from "@/components/profile/profile-avatar-card";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

function getPasswordStrength(pw: string): { label: string; score: number } {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"];
  return { label: labels[score] ?? "Weak", score };
}

export default function SettingsPage() {
  const router = useRouter();
  const [currentEmail, setCurrentEmail] = React.useState("");
  const [newEmail, setNewEmail] = React.useState("");
  const [emailMsg, setEmailMsg] = React.useState<string | null>(null);
  const [emailErr, setEmailErr] = React.useState<string | null>(null);
  const [emailBusy, setEmailBusy] = React.useState(false);

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPw, setShowPw] = React.useState(false);
  const [pwMsg, setPwMsg] = React.useState<string | null>(null);
  const [pwErr, setPwErr] = React.useState<string | null>(null);
  const [pwBusy, setPwBusy] = React.useState(false);

  const [confirmText, setConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setCurrentEmail(data.user.email);
    });
  }, []);

  async function handleEmailChange(e: React.FormEvent) {
    e.preventDefault();
    setEmailMsg(null);
    setEmailErr(null);
    setEmailBusy(true);
    try {
      const res = await fetch("/api/v1/account/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newEmail }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not request email change.");
      setEmailMsg(json.data.message);
      setNewEmail("");
    } catch (err) {
      setEmailErr(err instanceof Error ? err.message : "Email update failed.");
    } finally {
      setEmailBusy(false);
    }
  }

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    setPwErr(null);
    if (newPassword.length < 8) {
      setPwErr("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwErr("Passwords do not match.");
      return;
    }
    setPwBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      setPwMsg("Password updated securely via Supabase Auth.");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : "Password update failed.");
    } finally {
      setPwBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteError(null);
    setDeleting(true);
    try {
      const res = await fetch("/api/v1/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setDeleteError(json?.error?.message ?? "Could not delete account.");
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch {
      setDeleteError("Network error while deleting account.");
    } finally {
      setDeleting(false);
    }
  }

  const strength = getPasswordStrength(newPassword);

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Account & Privacy"
        title="Settings and account controls"
        description="Manage your photo, language, email, password, appearance, billing, job alerts, data export, and account erasure."
      />

      <ProfileAvatarCard displayName={currentEmail} />

      {/* Quick Settings Navigation Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-ur-ink">Security &amp; MFA</p>
                <p className="text-[11px] text-ur-slate">Authenticator, Email &amp; recovery</p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/settings/security">Open</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-ur-ink">
                  Billing &amp; Plans
                </p>
                <p className="text-[11px] text-ur-slate">Usage, invoices &amp; upgrades</p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/settings/billing">Manage</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-ur-ink">Job Alerts</p>
                <p className="text-[11px] text-ur-slate">Email frequency &amp; sponsors</p>
              </div>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/settings/alerts">Configure</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-ur-ink">Guided Tour</p>
                <p className="text-[11px] text-ur-slate">Replay the 10-step walkthrough</p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.dispatchEvent(new Event("upwardrole:start-tour"))}
            >
              Replay
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Email Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mail className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
            Email address
          </CardTitle>
          <CardDescription>
            Registered email: <strong className="text-ur-ink">{currentEmail || "Loading..."}</strong>.
            Changes require inbox verification before taking effect.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleEmailChange} className="space-y-3">
            {emailErr && (
              <p role="alert" className="flex items-center gap-1.5 text-xs text-[var(--ur-rose-text)]">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                {emailErr}
              </p>
            )}
            {emailMsg && (
              <p className="flex items-center gap-1.5 text-xs text-ur-emerald-text">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {emailMsg}
              </p>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Enter new email address"
                className="h-10 flex-1 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm sm:max-w-sm"
              />
              <Button type="submit" disabled={emailBusy}>
                {emailBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                Send verification
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Password Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
            Change password
          </CardTitle>
          <CardDescription>
            Managed securely by Supabase Auth — passwords are never stored in application tables.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            {pwErr && (
              <p role="alert" className="text-xs text-[var(--ur-rose-text)]">{pwErr}</p>
            )}
            {pwMsg && (
              <p className="text-xs text-ur-emerald-text">{pwMsg}</p>
            )}
            <div className="grid gap-3 sm:max-w-md">
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 8 characters)"
                  className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas pr-10 pl-3 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-ur-slate"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {newPassword && (
                <div className="space-y-1">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4].map((bar) => (
                      <span
                        key={bar}
                        className={`h-1.5 flex-1 rounded-full ${
                          bar <= strength.score ? "bg-ur-emerald" : "bg-ur-border"
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] text-ur-slate">Strength: {strength.label}</p>
                </div>
              )}
              <input
                type={showPw ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
              />
            </div>
            <Button type="submit" disabled={pwBusy}>
              {pwBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Update password
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Appearance & Language */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance &amp; language</CardTitle>
          <CardDescription>
            Switch between light/dark themes and choose your preferred UpwardRole app &amp; website
            language.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <ThemeToggle showLabel />
          <LanguageSwitcher className="h-9 px-3" />
        </CardContent>
      </Card>

      {/* Export & Delete */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Export your data</CardTitle>
          <CardDescription>
            Download a JSON copy of your profile, experiences, applications, CVs, and sessions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" asChild>
            <a href="/api/v1/profile/export" download>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download JSON export
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card className="border-ur-rose/35">
        <CardHeader>
          <CardTitle className="text-base text-[var(--ur-rose-text)]">
            Delete account &amp; all data
          </CardTitle>
          <CardDescription>
            Permanently erases your Auth account, database records, and private files.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {deleteError && <p className="text-xs text-[var(--ur-rose-text)]">{deleteError}</p>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder='Type "DELETE" to confirm'
              aria-label="Type DELETE to confirm account deletion"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm sm:w-64"
            />
            <Button
              variant="destructive"
              disabled={confirmText !== "DELETE" || deleting}
              onClick={handleDeleteAccount}
            >
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              )}
              Permanently delete
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
