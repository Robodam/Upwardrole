"use client";

import * as React from "react";
import { CheckCircle2, Heart, Loader2, MessageSquare, PhoneCall, Repeat2, Save, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Audience = "everyone" | "connections" | "nobody";
type MsgAudience = "everyone" | "connections";

export function ContentControlsCard() {
  const [allowLikes, setAllowLikes] = React.useState<Audience>("everyone");
  const [allowComments, setAllowComments] = React.useState<Audience>("everyone");
  const [allowReshares, setAllowReshares] = React.useState<Audience>("everyone");
  const [allowMessagesFrom, setAllowMessagesFrom] = React.useState<MsgAudience>("everyone");
  const [allowCallsFrom, setAllowCallsFrom] = React.useState<Audience>("everyone");
  const [profileVisibility, setProfileVisibility] = React.useState<
    "public" | "connections" | "private"
  >("public");
  const [saving, setSaving] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/v1/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const p = json?.data?.profile;
        if (!p) return;
        if (p.allow_likes) setAllowLikes(p.allow_likes);
        if (p.allow_comments) setAllowComments(p.allow_comments);
        if (p.allow_reshares) setAllowReshares(p.allow_reshares);
        if (p.allow_messages_from) setAllowMessagesFrom(p.allow_messages_from);
        if (p.allow_calls_from) setAllowCallsFrom(p.allow_calls_from);
        if (p.profile_visibility) setProfileVisibility(p.profile_visibility);
      })
      .catch(() => null);
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allowLikes,
          allowComments,
          allowReshares,
          allowMessagesFrom,
          allowCallsFrom,
          profileVisibility,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not save content controls.");
      setMsg("Content and interaction permissions saved and enforced server-side.");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Shield className="h-4 w-4 text-ur-emerald-text" />
          Content &amp; interaction controls (your own content)
        </CardTitle>
        <CardDescription>
          Decide who can interact with <strong>your</strong> posts, profile, and chat. These rules
          are strictly enforced on the server — disabling an action blocks it across APIs and feeds.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-ur-ink">
                <Heart className="h-3.5 w-3.5 text-ur-emerald-text" /> Likes &amp; reactions on my posts
              </span>
              <span className="block text-[11px] text-ur-slate">
                Choose who is allowed to like or react to content you publish.
              </span>
              <select
                value={allowLikes}
                onChange={(e) => setAllowLikes(e.target.value as Audience)}
                className="mt-1 h-9 w-full rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs"
              >
                <option value="everyone">Everyone (Enabled)</option>
                <option value="connections">Connections only</option>
                <option value="nobody">Nobody (Disabled)</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-ur-ink">
                <MessageSquare className="h-3.5 w-3.5 text-ur-emerald-text" /> Comments &amp; replies on my posts
              </span>
              <span className="block text-[11px] text-ur-slate">
                Control whether other members can comment on your posts.
              </span>
              <select
                value={allowComments}
                onChange={(e) => setAllowComments(e.target.value as Audience)}
                className="mt-1 h-9 w-full rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs"
              >
                <option value="everyone">Everyone (Enabled)</option>
                <option value="connections">Connections only</option>
                <option value="nobody">Nobody (Disabled)</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-ur-ink">
                <Repeat2 className="h-3.5 w-3.5 text-ur-emerald-text" /> Reshares of my posts &amp; profile
              </span>
              <span className="block text-[11px] text-ur-slate">
                Allow or prevent other members from resharing your updates.
              </span>
              <select
                value={allowReshares}
                onChange={(e) => setAllowReshares(e.target.value as Audience)}
                className="mt-1 h-9 w-full rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs"
              >
                <option value="everyone">Everyone (Enabled)</option>
                <option value="connections">Connections only</option>
                <option value="nobody">Nobody (Disabled)</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-ur-ink">
                <PhoneCall className="h-3.5 w-3.5 text-ur-emerald-text" /> Incoming audio &amp; video calls
              </span>
              <span className="block text-[11px] text-ur-slate">
                Prevent unwanted calls directly inside UpwardRole chat.
              </span>
              <select
                value={allowCallsFrom}
                onChange={(e) => setAllowCallsFrom(e.target.value as Audience)}
                className="mt-1 h-9 w-full rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs"
              >
                <option value="everyone">Everyone</option>
                <option value="connections">Connections only</option>
                <option value="nobody">Nobody (Disabled)</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
              <span className="font-semibold text-ur-ink">Who can message me</span>
              <select
                value={allowMessagesFrom}
                onChange={(e) => setAllowMessagesFrom(e.target.value as MsgAudience)}
                className="mt-1 h-9 w-full rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs"
              >
                <option value="everyone">Everyone on UpwardRole</option>
                <option value="connections">Connections only</option>
              </select>
            </label>

            <label className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
              <span className="font-semibold text-ur-ink">Profile visibility</span>
              <select
                value={profileVisibility}
                onChange={(e) =>
                  setProfileVisibility(e.target.value as "public" | "connections" | "private")
                }
                className="mt-1 h-9 w-full rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs"
              >
                <option value="public">Public (members &amp; search)</option>
                <option value="connections">Connections only</option>
                <option value="private">Private</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save content controls
            </Button>
            {msg && (
              <span className="flex items-center gap-1 text-xs text-ur-emerald-text">
                <CheckCircle2 className="h-4 w-4" /> {msg}
              </span>
            )}
            {err && <span className="text-xs text-[var(--ur-rose-text)]">{err}</span>}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
