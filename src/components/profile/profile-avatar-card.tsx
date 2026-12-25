"use client";

import * as React from "react";
import { Camera, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ProfileAvatarCard({
  initialUrl,
  displayName,
  onUpdated,
}: {
  initialUrl?: string | null;
  displayName?: string;
  onUpdated?: (url: string | null) => void;
}) {
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(initialUrl ?? null);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (initialUrl !== undefined) setAvatarUrl(initialUrl);
  }, [initialUrl]);

  async function saveUrl(url: string | null) {
    const res = await fetch("/api/v1/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatarUrl: url }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      throw new Error(json?.error?.message ?? "Could not save profile picture.");
    }
    setAvatarUrl(url);
    onUpdated?.(url);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("upwardrole:profile-updated", { detail: { avatarUrl: url } })
      );
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "avatars");
      const res = await fetch("/api/v1/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Photo upload failed.");
      await saveUrl(json.data.url);
      setMsg("Profile picture updated across UpwardRole.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload picture.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  async function handleRemove() {
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await saveUrl(null);
      setMsg("Profile picture removed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove picture.");
    } finally {
      setBusy(false);
    }
  }

  const initials = (displayName || "UR")
    .split(/\s+/)
    .map((p) => p[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Camera className="h-4 w-4 text-ur-emerald-text" />
          Profile picture &amp; avatar
        </CardTitle>
        <CardDescription>
          Upload a JPG, PNG, or WEBP photo. It appears on your dashboard, profile, network, and
          messages.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-5">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ur-emerald/35 bg-[var(--ur-accent-bg)] font-display text-xl font-bold text-[var(--ur-accent-fg)]">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt="Profile picture"
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[10px] bg-ur-forest px-4 text-xs font-semibold text-white transition-colors hover:bg-ur-emerald dark:text-[#08130e]">
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Camera className="h-3.5 w-3.5" />
              )}
              {avatarUrl ? "Change photo" : "Upload photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleUpload}
                className="hidden"
                disabled={busy}
              />
            </label>
            {avatarUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={handleRemove}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </Button>
            )}
          </div>
          {msg && (
            <p className="flex items-center gap-1 text-xs text-ur-emerald-text">
              <CheckCircle2 className="h-3.5 w-3.5" /> {msg}
            </p>
          )}
          {error && <p className="text-xs text-[var(--ur-rose-text)]">{error}</p>}
        </div>
      </CardContent>
    </Card>
  );
}
