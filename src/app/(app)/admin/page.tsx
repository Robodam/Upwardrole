"use client";

import * as React from "react";
import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  EyeOff,
  Gavel,
  RotateCcw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface AdminOverview {
  role: string;
  permissions: string[];
  analytics: {
    totalUsers: number;
    totalApplications: number;
    totalVacancies: number;
    tierCounts: { free: number; pro: number; premium: number; trialing: number };
  };
  users: Array<{
    id: string;
    full_name: string | null;
    email: string;
    headline: string | null;
    account_status: string;
    status_reason: string | null;
    planTier: string;
    adminRole: string | null;
  }>;
  adminRoles: Array<{ user_id: string; role: string; verified_email: string; granted_at: string }>;
  content: {
    posts: Array<{ id: string; body: string; post_type: string; is_hidden: boolean; deleted_at: string | null }>;
    vacancies: Array<{ id: string; title: string; company_name: string; status: string }>;
    ads: Array<{ id: string; name: string; title: string; status: string; impressions: number; clicks: number }>;
  };
  pendingActions: Array<{
    id: string;
    requested_by_role: string;
    action_type: string;
    target_type: string;
    target_id: string | null;
    reason: string;
    status: string;
    created_at: string;
  }>;
  platformSettings: Array<{ key: string; value: Record<string, unknown>; description: string | null }>;
  reports: Array<{ id: string; target_type: string; reason: string; status: string; created_at: string }>;
  auditLogs: Array<{
    id: string;
    action_type: string;
    target_type: string;
    reason: string | null;
    reversible: boolean;
    reverted_at: string | null;
    created_at: string;
  }>;
  migration0008Pending?: boolean;
}

const TABS = [
  "overview",
  "users",
  "content",
  "roles",
  "veto",
  "settings",
  "moderation",
  "audit",
] as const;

export default function AdminCentrePage() {
  const [data, setData] = React.useState<AdminOverview | null>(null);
  const [forbidden, setForbidden] = React.useState(false);
  const [mode, setMode] = React.useState<"admin" | "user">("admin");
  const [tab, setTab] = React.useState<(typeof TABS)[number]>("overview");
  const [userSearch, setUserSearch] = React.useState("");
  const [notice, setNotice] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);

  const [roleTargetId, setRoleTargetId] = React.useState("");
  const [roleSelection, setRoleSelection] = React.useState("moderator");
  const [roleReason, setRoleReason] = React.useState("");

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
    void load();
  }, [load]);

  async function runGovernance(payload: Record<string, unknown>, okMsg: string) {
    setNotice(null);
    setErr(null);
    const res = await fetch("/api/v1/admin/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setErr(json?.error?.message ?? "Admin action failed.");
      return;
    }
    setNotice(
      json?.data?.queuedForVeto
        ? "Action submitted to the Super Admin Veto / Approval Queue."
        : okMsg
    );
    await load();
  }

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
            {bootstrapError && <p role="alert" className="text-xs text-[var(--ur-rose-text)]">{bootstrapError}</p>}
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

  const isSuperAdmin = data?.role === "super_admin";
  const pendingCount = (data?.pendingActions ?? []).filter((p) => p.status === "pending").length;
  const filteredUsers = (data?.users ?? []).filter(
    (u) =>
      !userSearch ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.full_name ?? "").toLowerCase().includes(userSearch.toLowerCase())
  );

  const featureFlags = (data?.platformSettings ?? []).find((s) => s.key === "feature_flags")?.value ?? {
    communityEnabled: true,
    callsEnabled: true,
    stickersEnabled: true,
    adsEnabled: true,
    maintenanceMode: false,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <WorkspaceHeader
          badge={`Admin Centre · ${data?.role?.replace(/_/g, " ") ?? "RBAC"}`}
          title="Governance, Users, Content & Veto Authority"
          description="Server-enforced RBAC with append-only audit logging, role delegation, and Super Admin approval/veto gates."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" asChild>
            <Link href="/admin/feedback">Feedback Intelligence</Link>
          </Button>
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
      </div>

      {data?.migration0008Pending && (
        <div className="rounded-xl border border-ur-amber/40 bg-ur-amber/10 p-3 text-xs text-ur-ink">
          Run <code>supabase/migrations/0008_v21_admin_controls_calls_prefs.sql</code> in Supabase
          SQL Editor to activate the Veto Queue, platform feature flags, account suspension status,
          and append-only audit trigger.
        </div>
      )}

      {notice && (
        <p className="flex items-center gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </p>
      )}
      {err && (
        <p className="rounded-xl border border-ur-rose/35 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]">
          {err}
        </p>
      )}

      {mode === "user" ? (
        <Card>
          <CardContent className="flex items-center justify-between p-6 text-sm">
            <span>Previewing standard User Mode. Server-side admin privileges remain intact.</span>
            <Button size="sm" asChild><Link href="/overview">Go to User Dashboard</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-ur-border bg-ur-surface p-1.5">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  tab === t
                    ? "bg-ur-forest text-white dark:text-[#08130e]"
                    : "text-ur-slate hover:bg-ur-canvas hover:text-ur-ink"
                }`}
              >
                {t === "veto" ? `Veto Queue${pendingCount > 0 ? ` (${pendingCount})` : ""}` : t}
              </button>
            ))}
          </div>

          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-4">
                <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Total Users</p><p className="font-display text-2xl font-bold">{data?.analytics.totalUsers ?? 0}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Applications</p><p className="font-display text-2xl font-bold">{data?.analytics.totalApplications ?? 0}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Job Vacancies</p><p className="font-display text-2xl font-bold">{data?.analytics.totalVacancies ?? 0}</p></CardContent></Card>
                <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Pending Veto Items</p><p className="font-display text-2xl font-bold">{pendingCount}</p></CardContent></Card>
              </div>
              <Card>
                <CardHeader><CardTitle className="text-base">Publish Platform Announcement</CardTitle></CardHeader>
                <CardContent>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await fetch("/api/v1/admin/overview", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "publish_announcement", title: announcementTitle, body: announcementBody }),
                      });
                      setAnnouncementTitle("");
                      setAnnouncementBody("");
                      setNotice("Announcement published.");
                      await load();
                    }}
                    className="space-y-3"
                  >
                    <input required value={announcementTitle} onChange={(e) => setAnnouncementTitle(e.target.value)} placeholder="Announcement title" className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm" />
                    <textarea required rows={2} value={announcementBody} onChange={(e) => setAnnouncementBody(e.target.value)} placeholder="Announcement details..." className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm" />
                    <Button type="submit" size="sm">Publish</Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "users" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-ur-emerald-text" /> User &amp; account management
                </CardTitle>
                <CardDescription>
                  Suspend, block, reactivate, or permanently ban accounts with mandatory reason &amp; session revocation.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search by name or email..."
                  className="h-9 w-full rounded-lg border border-ur-border bg-ur-canvas px-3 text-xs sm:max-w-xs"
                />
                <div className="space-y-2 text-xs">
                  {filteredUsers.map((u) => (
                    <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3">
                      <div>
                        <p className="font-semibold text-ur-ink">
                          {u.full_name || "Unnamed member"}{" "}
                          {u.adminRole && <Badge variant="emerald">{u.adminRole}</Badge>}
                        </p>
                        <p className="text-ur-slate">
                          {u.email} · {u.planTier} · status:{" "}
                          <strong className="capitalize">{u.account_status}</strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {u.account_status !== "active" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const reason = window.prompt("Reason for reactivating this account:");
                              if (reason) void runGovernance({ action: "update_user_status", targetUserId: u.id, status: "active", reason }, "Account reactivated.");
                            }}
                          >
                            Reactivate
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const reason = window.prompt("Reason for suspending this account:");
                                if (reason) void runGovernance({ action: "update_user_status", targetUserId: u.id, status: "suspended", reason }, "Account suspended & sessions revoked.");
                              }}
                            >
                              Suspend
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const reason = window.prompt("Reason for blocking this account:");
                                if (reason) void runGovernance({ action: "update_user_status", targetUserId: u.id, status: "blocked", reason }, "Account blocked.");
                              }}
                            >
                              Block
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => {
                                const reason = window.prompt("Permanent BAN reason (audited & irreversible unless overridden):");
                                if (reason) void runGovernance({ action: "update_user_status", targetUserId: u.id, status: "banned", reason }, "Account permanently banned.");
                              }}
                            >
                              <Ban className="h-3 w-3" /> Ban
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "content" && (
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-base">Community Posts ({data?.content.posts.length ?? 0})</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {(data?.content.posts ?? []).map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ur-canvas p-3">
                      <p className="max-w-xl truncate text-ur-ink">
                        {p.body} {p.is_hidden && <Badge variant="neutral">Hidden</Badge>}{" "}
                        {p.deleted_at && <Badge variant="neutral">Deleted</Badge>}
                      </p>
                      <div className="flex gap-1.5">
                        {!p.is_hidden && !p.deleted_at ? (
                          <Button size="sm" variant="outline" onClick={() => {
                            const reason = window.prompt("Reason to hide post:");
                            if (reason) void runGovernance({ action: "moderate_content", contentType: "post", contentId: p.id, operation: "hide", reason }, "Post hidden.");
                          }}>
                            <EyeOff className="h-3 w-3" /> Hide
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" onClick={() => {
                            const reason = window.prompt("Reason to restore post:");
                            if (reason) void runGovernance({ action: "moderate_content", contentType: "post", contentId: p.id, operation: "restore", reason }, "Post restored.");
                          }}>
                            Restore
                          </Button>
                        )}
                        <Button size="sm" variant="destructive" onClick={() => {
                          const reason = window.prompt("Reason to soft-delete post:");
                          if (reason) void runGovernance({ action: "moderate_content", contentType: "post", contentId: p.id, operation: "delete", reason }, "Post soft-deleted.");
                        }}>
                          <Trash2 className="h-3 w-3" /> Delete
                        </Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-base">Job Vacancies ({data?.content.vacancies.length ?? 0}) &amp; Ads ({data?.content.ads.length ?? 0})</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {(data?.content.vacancies ?? []).map((v) => (
                    <div key={v.id} className="flex items-center justify-between gap-2 rounded-lg bg-ur-canvas p-2.5">
                      <span>{v.title} · {v.company_name} <Badge variant="neutral">{v.status}</Badge></span>
                      <Button size="sm" variant="outline" onClick={() => {
                        const op = v.status === "published" ? "hide" : "restore";
                        const reason = window.prompt(`Reason to ${op} vacancy:`);
                        if (reason) void runGovernance({ action: "moderate_content", contentType: "job", contentId: v.id, operation: op, reason }, `Vacancy ${op === "hide" ? "closed" : "restored"}.`);
                      }}>
                        {v.status === "published" ? "Close" : "Restore"}
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "roles" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserCog className="h-4 w-4 text-ur-emerald-text" /> Administrator privileges &amp; role hierarchy
                </CardTitle>
                <CardDescription>
                  {isSuperAdmin
                    ? "As Super Admin you may directly assign or revoke any administrator role."
                    : "Role changes submitted by non-Super-Admins enter the Super Admin Veto / Approval Queue."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!roleTargetId || !roleReason.trim()) return;
                    void runGovernance(
                      { action: "grant_role", targetUserId: roleTargetId, role: roleSelection, reason: roleReason.trim() },
                      "Administrator role granted."
                    );
                    setRoleReason("");
                  }}
                  className="grid gap-3 rounded-xl border border-ur-border bg-ur-canvas p-4 sm:grid-cols-3"
                >
                  <select required value={roleTargetId} onChange={(e) => setRoleTargetId(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs">
                    <option value="">Select member...</option>
                    {(data?.users ?? []).map((u) => (
                      <option key={u.id} value={u.id}>{u.email}</option>
                    ))}
                  </select>
                  <select value={roleSelection} onChange={(e) => setRoleSelection(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs">
                    <option value="super_admin">Super Administrator</option>
                    <option value="admin">Administrator</option>
                    <option value="moderator">Moderator</option>
                    <option value="support">Support Agent</option>
                    <option value="content_manager">Content Manager</option>
                    <option value="marketing_manager">Marketing Manager</option>
                  </select>
                  <input required value={roleReason} onChange={(e) => setRoleReason(e.target.value)} placeholder="Mandatory reason..." className="h-9 rounded-lg border border-ur-border bg-ur-surface px-2.5 text-xs" />
                  <Button type="submit" size="sm" className="sm:col-span-3 sm:w-fit">Grant / Update Role</Button>
                </form>

                <div className="space-y-2 text-xs">
                  {(data?.adminRoles ?? []).map((r) => (
                    <div key={r.user_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ur-canvas p-3">
                      <div>
                        <p className="font-semibold text-ur-ink">{r.verified_email}</p>
                        <p className="text-ur-slate">Role: {r.role.replace(/_/g, " ")}</p>
                      </div>
                      <Button size="sm" variant="destructive" onClick={() => {
                        const reason = window.prompt(`Reason to revoke ${r.role} from ${r.verified_email}:`);
                        if (reason) void runGovernance({ action: "revoke_role", targetUserId: r.user_id, reason }, "Role revoked.");
                      }}>
                        Revoke
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {tab === "veto" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Gavel className="h-4 w-4 text-ur-emerald-text" /> Super Admin Veto &amp; Approval Gate
                </CardTitle>
                <CardDescription>
                  High-impact actions proposed by administrators wait here until a Super Admin approves or vetoes them.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {(data?.pendingActions ?? []).length === 0 ? (
                  <p className="py-6 text-center text-ur-slate">No pending critical actions awaiting review.</p>
                ) : (
                  (data?.pendingActions ?? []).map((p) => (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3">
                      <div>
                        <p className="font-semibold text-ur-ink">{p.action_type.replace(/_/g, " ")} · <Badge variant="neutral">{p.status}</Badge></p>
                        <p className="text-ur-slate">Requested by {p.requested_by_role} — {p.reason}</p>
                      </div>
                      {isSuperAdmin && p.status === "pending" && (
                        <div className="flex gap-1.5">
                          <Button size="sm" onClick={() => {
                            const decisionReason = window.prompt("Approval note:");
                            if (decisionReason) void runGovernance({ action: "veto_decision", pendingActionId: p.id, decision: "approve", decisionReason }, "Action approved & executed.");
                          }}>Approve &amp; Execute</Button>
                          <Button size="sm" variant="destructive" onClick={() => {
                            const decisionReason = window.prompt("Veto reason (blocks execution):");
                            if (decisionReason) void runGovernance({ action: "veto_decision", pendingActionId: p.id, decision: "veto", decisionReason }, "Action vetoed.");
                          }}>Veto</Button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          )}

          {tab === "settings" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Settings2 className="h-4 w-4 text-ur-emerald-text" /> Platform feature flags
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {Object.entries(featureFlags).map(([flag, val]) => (
                  <div key={flag} className="flex items-center justify-between rounded-xl bg-ur-canvas p-3">
                    <span className="font-medium text-ur-ink">{flag}</span>
                    <Button
                      size="sm"
                      variant={val ? "default" : "outline"}
                      onClick={() => {
                        const reason = window.prompt(`Reason to toggle ${flag}:`) || "Admin configuration update";
                        void runGovernance(
                          { action: "update_setting", key: "feature_flags", value: { ...featureFlags, [flag]: !val }, reason },
                          `Updated ${flag}.`
                        );
                      }}
                    >
                      {val ? "Enabled" : "Disabled"}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {tab === "moderation" && (
            <Card>
              <CardHeader><CardTitle className="text-base">Moderation Queue ({data?.reports.length ?? 0})</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-xs">
                {(data?.reports ?? []).map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-ur-canvas p-2.5">
                    <span>{r.target_type} · {r.reason}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="neutral">{r.status}</Badge>
                      {r.status === "open" && (
                        <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={async () => {
                          await fetch("/api/v1/admin/overview", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "resolve_report", reportId: r.id, status: "actioned" }),
                          });
                          await load();
                        }}>Action</Button>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {tab === "audit" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldCheck className="h-4 w-4 text-ur-emerald-text" /> Append-Only Audit Log &amp; Safe Restore
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {(data?.auditLogs ?? []).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ur-canvas p-2.5">
                    <div>
                      <span className="font-medium text-ur-ink">{log.action_type.replace(/_/g, " ")}</span>
                      {log.reason && <span className="ml-2 text-ur-slate">— {log.reason}</span>}
                    </div>
                    {log.reversible && !log.reverted_at ? (
                      <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={async () => {
                        await fetch("/api/v1/admin/overview", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ action: "undo_log", auditLogId: log.id }),
                        });
                        await load();
                      }}>
                        <RotateCcw className="h-3 w-3" /> Undo
                      </Button>
                    ) : log.reverted_at ? (
                      <Badge variant="neutral">Reverted</Badge>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
