"use client";

import * as React from "react";
import Link from "next/link";
import { RotateCcw, ShieldAlert, ShieldCheck } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AdminOverview {
  role: string;
  analytics: {
    totalUsers: number;
    totalApplications: number;
    totalVacancies: number;
    tierCounts: { free: number; pro: number; premium: number; trialing: number };
  };
  reports: Array<{ id: string; target_type: string; reason: string; status: string; created_at: string }>;
  feedback: Array<{ id: string; feature_area: string; ai_category: string; comment: string }>;
  auditLogs: Array<{ id: string; action_type: string; target_type: string; reversible: boolean; reverted_at: string | null; created_at: string }>;
}

export default function AdminCentrePage() {
  const [data, setData] = React.useState<AdminOverview | null>(null);
  const [forbidden, setForbidden] = React.useState(false);
  const [mode, setMode] = React.useState<"admin" | "user">("admin");
  const [announcementTitle, setAnnouncementTitle] = React.useState("");
  const [announcementBody, setAnnouncementBody] = React.useState("");
  const [bootstrapSecret, setBootstrapSecret] = React.useState("");
  const [bootstrapError, setBootstrapError] = React.useState<string | null>(null);
  const [bootstrapBusy, setBootstrapBusy] = React.useState(false);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/v1/admin/overview");
    if (res.status === 403 || res.status === 401) {
      setForbidden(true);
      return;
    }
    if (res.ok) {
      setForbidden(false);
      setData((await res.json()).data);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleClaimAdmin(e: React.FormEvent) {
    e.preventDefault();
    setBootstrapError(null);
    setBootstrapBusy(true);
    try {
      const res = await fetch("/api/v1/admin/bootstrap", {
        method: "POST",
        headers: { "x-admin-bootstrap-secret": bootstrapSecret.trim() },
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setBootstrapError(
          json?.error?.message ?? "Could not verify initial admin bootstrap secret."
        );
        return;
      }
      setBootstrapSecret("");
      await load();
    } catch {
      setBootstrapError("Network error while provisioning admin role.");
    } finally {
      setBootstrapBusy(false);
    }
  }

  if (forbidden) {
    return (
      <Card className="mx-auto max-w-xl border-ur-rose/35">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[var(--ur-rose-text)]">
            <ShieldAlert className="h-5 w-5" /> Restricted Administrator Area
          </CardTitle>
          <CardDescription>
            Administrator access is strictly protected by verified server-side RBAC (
            <code>admin_roles</code>). Email addresses are never auto-elevated without verified
            provisioning.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleClaimAdmin} className="space-y-3 rounded-xl border border-ur-border bg-ur-canvas p-4">
            <p className="text-xs font-semibold text-ur-ink">
              Initial owner bootstrap (approved verified emails only)
            </p>
            <input
              type="password"
              required
              value={bootstrapSecret}
              onChange={(e) => setBootstrapSecret(e.target.value)}
              placeholder="Paste ADMIN_BOOTSTRAP_SECRET"
              className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm"
            />
            {bootstrapError && (
              <p role="alert" className="text-xs text-[var(--ur-rose-text)]">
                {bootstrapError}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={bootstrapBusy || !bootstrapSecret.trim()}>
                {bootstrapBusy ? "Verifying..." : "Activate Admin Access"}
              </Button>
              <Button variant="outline" size="sm" asChild>
                <Link href="/overview">Return to Dashboard</Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <WorkspaceHeader
          badge={`Admin Centre · ${data?.role ?? "RBAC"}`}
          title="Platform administration & moderation"
          description="Protected by verified role-based access control and immutable audit logging."
        />
        <div className="inline-flex rounded-xl border border-ur-border bg-ur-surface p-1">
          {(["admin", "user"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                mode === m ? "bg-ur-forest text-white dark:text-[#08130e]" : "text-ur-slate"
              }`}
            >
              {m} Mode
            </button>
          ))}
        </div>
      </div>

      {mode === "user" ? (
        <Card>
          <CardContent className="flex items-center justify-between p-6 text-sm">
            <span>Previewing standard User Mode. Backend admin permissions remain strictly enforced.</span>
            <Button size="sm" asChild><Link href="/overview">Go to User Dashboard</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Total Users</p><p className="font-display text-2xl font-bold">{data?.analytics.totalUsers ?? 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Applications</p><p className="font-display text-2xl font-bold">{data?.analytics.totalApplications ?? 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Job Vacancies</p><p className="font-display text-2xl font-bold">{data?.analytics.totalVacancies ?? 0}</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Paid / Trials</p><p className="font-display text-2xl font-bold">{(data?.analytics.tierCounts.pro ?? 0) + (data?.analytics.tierCounts.premium ?? 0)} / {data?.analytics.tierCounts.trialing ?? 0}</p></CardContent></Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Publish Platform Announcement</CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await fetch("/api/v1/admin/overview", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "publish_announcement",
                      title: announcementTitle,
                      body: announcementBody,
                    }),
                  });
                  setAnnouncementTitle("");
                  setAnnouncementBody("");
                  load();
                }}
                className="space-y-3"
              >
                <input required value={announcementTitle} onChange={(e) => setAnnouncementTitle(e.target.value)} placeholder="Announcement title" className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm" />
                <textarea required rows={2} value={announcementBody} onChange={(e) => setAnnouncementBody(e.target.value)} placeholder="Announcement details..." className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm" />
                <Button type="submit" size="sm">Publish</Button>
              </form>
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Moderation Queue ({data?.reports.length ?? 0})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {(data?.reports ?? []).map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-ur-canvas p-2.5">
                    <span>{r.target_type} · {r.reason}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="neutral">{r.status}</Badge>
                      {r.status === "open" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-[11px]"
                          onClick={async () => {
                            await fetch("/api/v1/admin/overview", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ action: "resolve_report", reportId: r.id, status: "actioned" }),
                            });
                            load();
                          }}
                        >
                          Action
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-ur-emerald-text" /> Audit Log &amp; Controlled Undo
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {(data?.auditLogs ?? []).map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-2 rounded-lg bg-ur-canvas p-2.5">
                    <span>{log.action_type.replace(/_/g, " ")}</span>
                    {log.reversible && !log.reverted_at ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-[11px]"
                        onClick={async () => {
                          await fetch("/api/v1/admin/overview", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "undo_log", auditLogId: log.id }),
                          });
                          load();
                        }}
                      >
                        <RotateCcw className="h-3 w-3" /> Undo
                      </Button>
                    ) : log.reverted_at ? (
                      <Badge variant="neutral">Reverted</Badge>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
