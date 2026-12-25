"use client";

import Link from "next/link";
import { Compass, ShieldCheck } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function HelpPage() {
  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Help Centre"
        title="How UpwardRole works"
        description="Clear, honest guidance on ATS estimates, TrustCheck, security, and regional CV conventions."
      />

      <Card className="border-ur-emerald/35">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Compass className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Interactive 10-step guided tour
            </CardTitle>
            <CardDescription>
              Revisit the walkthrough covering your dashboard, Career Profile, Resume Studio, Job
              Match, ATS &amp; TrustCheck, Interview Coach, Marketplace, UR Coach, Security, and
              Billing.
            </CardDescription>
          </div>
          <Button
            onClick={() => window.dispatchEvent(new Event("upwardrole:start-tour"))}
            className="shrink-0"
          >
            Replay Guided Tour
          </Button>
        </CardHeader>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Are ATS scores guaranteed?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ur-slate">
            No. UpwardRole separates formatting compatibility, keyword coverage, and requirement
            coverage as estimates to help you improve clarity — never a guarantee of employer ATS
            outcomes.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Will AI invent experience?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ur-slate">
            No. Suggestions must trace back to confirmed Career Profile records, and you always
            review and approve changes before they enter a saved document.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              Lost access to your MFA device?
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-ur-slate">
            <p>
              Use one of your saved 8-character backup recovery codes on the two-step verification
              screen. You can also manage methods and regenerate codes anytime inside Security
              settings.
            </p>
            <Button variant="outline" size="sm" asChild>
              <Link href="/settings/security">Open Security &amp; MFA</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">What happens if I downgrade my plan?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ur-slate">
            Paid access remains active until the end of your current billing period. Your CVs,
            Career Profile, applications, and saved jobs are never deleted when downgrading.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
