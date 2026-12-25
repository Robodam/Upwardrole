"use client";

import * as React from "react";
import Link from "next/link";
import { Eye, Lock, Search, UserCheck, UserPlus } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface Person {
  id: string;
  full_name: string;
  headline: string | null;
  industry: string | null;
}

interface NetworkState {
  connections: Person[];
  incomingRequests: Array<{ id: string; sender_user_id: string; profile: Person | null }>;
  outgoingRequests: Array<{ id: string; receiver_user_id: string; profile: Person | null }>;
  suggestions: Person[];
  followersCount: number;
  followingIds: string[];
}

interface ProfileViewsData {
  totalViews: number;
  weeklyViews: number;
  distinctViewerCount: number;
  visibleLimit: number | null;
  restrictedCount: number;
  viewers: Array<{ id: string; fullName: string; headline: string; viewedAt: string }>;
}

export default function NetworkPage() {
  const [q, setQ] = React.useState("");
  const [net, setNet] = React.useState<NetworkState | null>(null);
  const [views, setViews] = React.useState<ProfileViewsData | null>(null);

  const load = React.useCallback(async () => {
    const [nRes, vRes] = await Promise.all([
      fetch(`/api/v1/network?q=${encodeURIComponent(q.trim())}`),
      fetch("/api/v1/profile/views"),
    ]);
    if (nRes.ok) setNet((await nRes.json()).data);
    if (vRes.ok) setViews((await vRes.json()).data);
  }, [q]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function act(payload: Record<string, unknown>) {
    await fetch("/api/v1/network", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Network"
        title="Connections, followers & profile viewers"
        description="Discover professionals, manage connection requests, and track who viewed your UpwardRole profile."
      />

      {/* Profile Viewers Card with Free 4-Viewer Cap */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Eye className="h-4 w-4 text-ur-emerald-text" />
            Profile analytics &amp; viewers
          </CardTitle>
          <CardDescription>
            {views?.totalViews ?? 0} total views · {views?.weeklyViews ?? 0} this week ·{" "}
            {net?.followersCount ?? 0} followers
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {(views?.viewers?.length ?? 0) > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {views!.viewers.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-ur-border bg-ur-canvas px-3.5 py-2.5 text-xs"
                >
                  <p className="font-semibold text-ur-ink">{v.fullName}</p>
                  <p className="text-ur-slate">{v.headline}</p>
                </div>
              ))}
            </div>
          )}
          {(views?.restrictedCount ?? 0) > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-amber/35 bg-ur-amber-bg p-3 text-xs text-[var(--ur-amber-text)]">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                You have reached your free profile-view limit. Upgrade your membership to discover{" "}
                {views!.restrictedCount} more professional(s) viewing your profile.
              </span>
              <Button size="sm" asChild>
                <Link href="/settings/billing">Upgrade</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ur-slate" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search professionals by name, role, or industry..."
          className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface pr-3 pl-9 text-sm"
        />
      </div>

      {/* Pending Requests */}
      {(net?.incomingRequests?.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pending requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {net!.incomingRequests.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3 text-sm"
              >
                <span>{r.profile?.full_name ?? "UpwardRole member"}</span>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => act({ action: "accept_request", requestId: r.id })}>
                    Accept
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => act({ action: "ignore_request", requestId: r.id })}>
                    Ignore
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* My Connections */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="h-4 w-4 text-ur-emerald-text" />
            My Network ({net?.connections?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(net?.connections?.length ?? 0) === 0 ? (
            <p className="text-sm text-ur-slate sm:col-span-2">
              No connections yet. Send requests to peers below to grow your network.
            </p>
          ) : (
            net!.connections.map((c) => (
              <div key={c.id} className="space-y-2 rounded-xl border border-ur-border bg-ur-canvas p-3.5 text-xs">
                <p className="font-semibold text-ur-ink">{c.full_name || "Member"}</p>
                <p className="text-ur-slate">{c.headline || c.industry || "UpwardRole member"}</p>
                <Button size="sm" variant="outline" asChild className="w-full">
                  <Link href="/messages">Message</Link>
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Suggested Connections */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Suggested professionals</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(net?.suggestions ?? []).map((p) => {
            const isFollowing = (net?.followingIds ?? []).includes(p.id);
            return (
              <div key={p.id} className="space-y-2.5 rounded-xl border border-ur-border bg-ur-canvas p-3.5 text-xs">
                <div>
                  <p className="font-semibold text-ur-ink">{p.full_name || "UpwardRole member"}</p>
                  <p className="text-ur-slate">{p.headline || p.industry || "Member"}</p>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() => act({ action: "send_request", targetUserId: p.id })}
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Connect
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      act({ action: isFollowing ? "unfollow" : "follow", targetUserId: p.id })
                    }
                  >
                    {isFollowing ? <Badge variant="emerald">Following</Badge> : "Follow"}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
