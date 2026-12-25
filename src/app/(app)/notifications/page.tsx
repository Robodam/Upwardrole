"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface NotificationRow {
  id: string;
  category: string;
  title: string;
  body: string;
  href: string | null;
  is_read: boolean;
  created_at: string;
}

const CATEGORIES = ["all", "employment", "profile", "networking", "content", "subscription", "platform"];

export default function NotificationsPage() {
  const [items, setItems] = React.useState<NotificationRow[]>([]);
  const [category, setCategory] = React.useState("all");
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/notifications?category=${category}`);
      if (res.ok) {
        const json = await res.json();
        setItems(json.data.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [category]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function markAllRead() {
    await fetch("/api/v1/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_all_read" }),
    });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <WorkspaceHeader
          badge="Notifications"
          title="Your notification centre"
          description="Employment updates, interview invites, profile views, networking activity, and platform announcements."
        />
        <Button size="sm" variant="outline" onClick={markAllRead}>
          <CheckCheck className="h-4 w-4" />
          Mark all read
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`rounded-full border px-3 py-1 text-xs font-medium capitalize transition-colors ${
              category === c
                ? "border-ur-forest bg-ur-forest text-white dark:text-[#08130e]"
                : "border-ur-border bg-ur-surface text-ur-slate hover:text-ur-ink"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl bg-ur-surface" />
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center text-sm text-ur-slate">
            <Bell className="h-6 w-6" />
            <span>You&apos;re all caught up — no notifications in this category yet.</span>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card key={n.id} className={n.is_read ? "opacity-80" : "border-ur-emerald/40"}>
              <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant={n.is_read ? "neutral" : "emerald"}>{n.category}</Badge>
                    <p className="font-display text-sm font-semibold text-ur-ink">{n.title}</p>
                  </div>
                  <p className="text-xs text-ur-slate">{n.body}</p>
                  <p className="text-[11px] text-ur-slate">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
                {n.href && (
                  <Button
                    size="sm"
                    variant="outline"
                    asChild
                    onClick={() =>
                      fetch("/api/v1/notifications", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "mark_read", id: n.id }),
                      })
                    }
                  >
                    <Link href={n.href}>View</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
