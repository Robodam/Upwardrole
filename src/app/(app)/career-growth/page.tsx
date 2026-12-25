"use client";

import * as React from "react";
import { Loader2, Sparkles, TrendingUp } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/motion/motion-primitives";

interface GrowthData {
  periodKey: string;
  monthly: Record<string, number>;
  totals: Record<string, number>;
  reports: Array<{
    id: string;
    period_key: string;
    ai_summary: string;
    observations: string[];
    improvements: string[];
    next_steps: string[];
    suggested_skills: string[];
  }>;
}

export default function CareerGrowthPage() {
  const [data, setData] = React.useState<GrowthData | null>(null);
  const [generating, setGenerating] = React.useState(false);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/v1/growth");
    if (res.ok) setData((await res.json()).data);
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function generateReport() {
    setGenerating(true);
    try {
      await fetch("/api/v1/growth", { method: "POST" });
      await load();
    } finally {
      setGenerating(false);
    }
  }

  const bars = [
    { label: "Applications", value: data?.monthly.applications ?? 0, max: 10 },
    { label: "CV updates", value: data?.monthly.cvUpdates ?? 0, max: 10 },
    { label: "Interviews", value: data?.monthly.interviews ?? 0, max: 10 },
    { label: "Skills added", value: data?.monthly.skillsAdded ?? 0, max: 10 },
    { label: "Connections", value: data?.monthly.connections ?? 0, max: 10 },
    { label: "Posts published", value: data?.monthly.postsPublished ?? 0, max: 10 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <WorkspaceHeader
          badge="My Career Growth"
          title={`Monthly progress (${data?.periodKey ?? "Current month"})`}
          description="Real activity tracked directly from your UpwardRole workspace, plus constructive AI monthly feedback."
        />
        <Button onClick={generateReport} disabled={generating}>
          {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          Generate AI Monthly Report
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4 text-ur-emerald-text" />
            This month&apos;s activity chart
          </CardTitle>
          <CardDescription>
            Activity metrics reflect your preparation effort — never presented as a guarantee of employment outcomes.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {bars.map((b) => (
            <div key={b.label} className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3.5">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-ur-ink">{b.label}</span>
                <span className="font-bold text-ur-forest">{b.value}</span>
              </div>
              <ProgressBar value={Math.min(100, Math.round((b.value / b.max) * 100))} />
            </div>
          ))}
        </CardContent>
      </Card>

      {(data?.reports ?? []).map((r) => (
        <Card key={r.id}>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Badge variant="emerald">{r.period_key}</Badge>
              <CardTitle className="text-base">AI Monthly Career Feedback</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-ur-ink">{r.ai_summary}</p>
            {r.next_steps.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-ur-forest uppercase">Recommended next steps</p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-ur-slate">
                  {r.next_steps.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
            )}
            {r.suggested_skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {r.suggested_skills.map((s) => <Badge key={s} variant="neutral">{s}</Badge>)}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
