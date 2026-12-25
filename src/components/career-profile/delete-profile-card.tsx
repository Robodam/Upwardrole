"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function DeleteProfileCard() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [phrase, setPhrase] = React.useState("");
  const [disconnect, setDisconnect] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/career-profile/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationPhrase: phrase.trim(),
          disconnectIntegrations: disconnect,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not clear career profile.");
      }
      setDone(json.data.message);
      setPhrase("");
      setOpen(false);
      window.dispatchEvent(
        new CustomEvent("upwardrole:profile-updated", { detail: { avatarUrl: null } })
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="border-ur-rose/35">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base text-[var(--ur-rose-text)]">
          <AlertTriangle className="h-4 w-4" />
          Delete career profile and start again
        </CardTitle>
        <CardDescription>
          Safely wipe your current career profile before creating a fresh one or uploading a
          replacement CV.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {done && (
          <p className="flex items-center gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-3 text-ur-emerald-text">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {done}
          </p>
        )}

        {!open ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="border-ur-rose/45 text-[var(--ur-rose-text)] hover:bg-ur-rose-bg"
            onClick={() => {
              setDone(null);
              setError(null);
              setOpen(true);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete career profile and start again
          </Button>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-3 rounded-xl border border-ur-rose/35 bg-ur-rose-bg/40 p-4">
            <div className="space-y-1 text-ur-ink">
              <p className="font-semibold">What will be deleted:</p>
              <p className="text-ur-slate">
                Headline, summary/bio, employment history, education, skills, certifications,
                projects, volunteering, languages, avatar, and imported GitHub/LinkedIn project
                items. Profile visibility is reset to Private.
              </p>
              <p className="pt-1 font-semibold">What stays completely safe:</p>
              <p className="text-ur-slate">
                Your account login, email, password, MFA, subscription/billing history, messages,
                job applications, and interview history are NOT deleted.
              </p>
            </div>

            <label className="flex items-center gap-2 text-ur-ink">
              <input
                type="checkbox"
                checked={disconnect}
                onChange={(e) => setDisconnect(e.target.checked)}
              />
              Also disconnect linked GitHub / LinkedIn project imports
            </label>

            <label className="block space-y-1 font-medium text-ur-ink">
              <span>
                Type <code>DELETE MY PROFILE</code> to confirm:
              </span>
              <input
                required
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                placeholder="DELETE MY PROFILE"
                className="h-9 w-full rounded-lg border border-ur-rose/45 bg-ur-surface px-3 text-sm sm:max-w-xs"
              />
            </label>

            {error && <p className="text-[var(--ur-rose-text)]">{error}</p>}

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                size="sm"
                variant="destructive"
                disabled={busy || phrase.trim() !== "DELETE MY PROFILE"}
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Confirm delete &amp; start fresh
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
