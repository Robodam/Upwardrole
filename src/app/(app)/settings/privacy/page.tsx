"use client";

import * as React from "react";
import Link from "next/link";
import { Cookie, Download, Shield } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { ContentControlsCard } from "@/components/settings/content-controls-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function PrivacyCentrePage() {
  const [requests, setRequests] = React.useState<Array<{ id: string; request_type: string; status: string; created_at: string }>>([]);
  const [requestType, setRequestType] = React.useState("access");
  const [details, setDetails] = React.useState("");
  const [notice, setNotice] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/v1/privacy/requests");
    if (res.ok) setRequests((await res.json()).data.requests ?? []);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function submitDsr(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/privacy/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestType, details }),
    });
    if (res.ok) {
      setDetails("");
      setNotice("Your GDPR data subject request has been logged.");
      load();
    }
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="GDPR Privacy Centre"
        title="Your data, consents & privacy rights"
        description="Manage cookies, content interaction controls, submit Data Subject Requests, download your data, and review connected integrations."
      />

      <ContentControlsCard />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Cookie className="h-4 w-4 text-ur-emerald-text" /> Cookie preferences
            </CardTitle>
            <CardDescription>Review or withdraw consent for optional analytics and advertising cookies.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={() => window.dispatchEvent(new Event("upwardrole:cookie-preferences"))}>
              Manage Cookie Preferences
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Download className="h-4 w-4 text-ur-emerald-text" /> Download personal data
            </CardTitle>
            <CardDescription>Export a portable JSON archive of your profile, CVs, applications, and history.</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button asChild><a href="/api/v1/profile/export" download>Export JSON</a></Button>
            <Button variant="outline" asChild><Link href="/legal">Legal Centre</Link></Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4 text-ur-emerald-text" /> Submit a Data Subject Request (GDPR)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {notice && <p className="rounded-xl bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">{notice}</p>}
          <form onSubmit={submitDsr} className="space-y-3">
            <select value={requestType} onChange={(e) => setRequestType(e.target.value)} className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm sm:max-w-xs">
              <option value="access">Right of access</option>
              <option value="export">Data portability export</option>
              <option value="correction">Data correction</option>
              <option value="erasure">Erasure request</option>
              <option value="withdraw_consent">Withdraw processing consent</option>
            </select>
            <textarea rows={2} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Optional details..." className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm" />
            <Button type="submit" size="sm">Submit request</Button>
          </form>
          {requests.length > 0 && (
            <div className="divide-y divide-ur-border border-t border-ur-border pt-2 text-xs">
              {requests.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-2">
                  <span className="capitalize text-ur-ink">{r.request_type.replace(/_/g, " ")}</span>
                  <Badge variant="neutral">{r.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
