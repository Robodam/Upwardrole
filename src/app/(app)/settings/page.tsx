"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, Loader2, Trash2 } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

export default function SettingsPage() {
  const router = useRouter();
  const [confirmText, setConfirmText] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleDeleteAccount() {
    setError(null);
    setDeleting(true);
    try {
      const res = await fetch("/api/v1/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "DELETE" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not delete account.");
        return;
      }
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while deleting account.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Account & Privacy"
        title="Settings and data controls"
        description="Export your complete workspace data or permanently erase your account and private files."
      />

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>
            Switch between UpwardRole’s calm warm-canvas light theme and forest-charcoal dark
            theme. Your preference is saved automatically on this device.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeToggle showLabel />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Export your data</CardTitle>
          <CardDescription>
            Download a JSON copy of your profile, experiences, applications, CVs, and interview
            sessions.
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
          <CardTitle className="text-[var(--ur-rose-text)]">Delete account &amp; all data</CardTitle>
          <CardDescription>
            This permanently deletes your Supabase Auth account, all database records, and all
            uploaded/exported files. This action cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {error && <p className="text-xs text-[var(--ur-rose-text)]">{error}</p>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder='Type "DELETE" to confirm'
              aria-label="Type DELETE to confirm account deletion"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm sm:w-64"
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
