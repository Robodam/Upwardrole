"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Loader2,
  ShieldAlert,
  Sparkles,
  Star,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface FeedbackRow {
  id: string;
  feature_area: string;
  rating: number | null;
  comment: string;
  ai_category: string;
  status?: string;
  created_at: string;
}

interface FeedbackAnalysis {
  sampleSize: number;
  insufficientData: boolean;
  averageRating: number | null;
  medianRating: number | null;
  distribution: Record<number, number>;
  byFeature: Array<{ feature: string; count: number; avgRating: number | null }>;
  themes: Array<{ category: string; count: number; sampleLabel: string }>;
  summary: string;
  recommendations: string[];
}

interface FeedbackReport {
  id: string;
  period_type: string;
  period_start: string;
  period_end: string;
  summary: string;
  recommendations: string[];
  sample_size: number;
  generation_status: string;
  created_at: string;
}

export default function AdminFeedbackCentrePage() {
  const [forbidden, setForbidden] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [submissions, setSubmissions] = React.useState<FeedbackRow[]>([]);
  const [analysis, setAnalysis] = React.useState<FeedbackAnalysis | null>(null);
  const [reports, setReports] = React.useState<FeedbackReport[]>([]);
  const [period, setPeriod] = React.useState("all");
  const [feature, setFeature] = React.useState("");
  const [rating, setRating] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");
  const [customStart, setCustomStart] = React.useState("");
  const [customEnd, setCustomEnd] = React.useState("");
  const [analyzing, setAnalyzing] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);

  const buildQuery = React.useCallback(
    (extra?: Record<string, string>) => {
      const qs = new URLSearchParams();
      if (period) qs.set("period", period);
      if (feature) qs.set("feature", feature);
      if (rating) qs.set("rating", rating);
      if (statusFilter) qs.set("status", statusFilter);
      if (period === "custom" && customStart && customEnd) {
        qs.set("start", customStart);
        qs.set("end", customEnd);
      }
      if (extra) {
        for (const [k, v] of Object.entries(extra)) qs.set(k, v);
      }
      return qs.toString();
    },
    [period, feature, rating, statusFilter, customStart, customEnd]
  );

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/feedback?${buildQuery()}`);
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setForbidden(false);
        setSubmissions(json.data.submissions ?? []);
        setAnalysis(json.data.analysis ?? null);
        setReports(json.data.reports ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  React.useEffect(() => {
    void load();
  }, [load]);

  function triggerExport(targetPeriod: string, format: "csv" | "xlsx") {
    const qs = new URLSearchParams();
    qs.set("period", targetPeriod);
    qs.set("export", format);
    if (feature) qs.set("feature", feature);
    if (rating) qs.set("rating", rating);
    if (statusFilter) qs.set("status", statusFilter);
    if (targetPeriod === "custom" && customStart && customEnd) {
      qs.set("start", customStart);
      qs.set("end", customEnd);
    }
    window.location.href = `/api/v1/admin/feedback?${qs.toString()}`;
  }

  async function generateReport(periodType: "weekly" | "monthly") {
    setAnalyzing(true);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/admin/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_report",
          periodType,
          period: periodType === "weekly" ? "this_week" : "this_month",
        }),
      });
      if (res.ok) {
        setNotice(`Generated ${periodType} evidence-based feedback analysis.`);
        await load();
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function updateStatus(id: string, nextStatus: "reviewed" | "actioned") {
    await fetch("/api/v1/admin/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_status", id, status: nextStatus }),
    });
    await load();
  }

  if (forbidden) {
    return (
      <Card className="mx-auto max-w-lg border-ur-rose/35">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[var(--ur-rose-text)]">
            <ShieldAlert className="h-5 w-5" /> Authorised Administrators Only
          </CardTitle>
          <CardDescription>
            The Feedback Intelligence Centre is restricted strictly to administrators with the{" "}
            <code>view_feedback</code> permission.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" asChild>
            <Link href="/overview">Return to Dashboard</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const featureList = Array.from(new Set(submissions.map((s) => s.feature_area)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link
            href="/admin"
            className="mb-2 inline-flex items-center gap-1 text-xs text-ur-slate hover:text-ur-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Admin Centre
          </Link>
          <WorkspaceHeader
            badge="Private · Feedback Intelligence"
            title="Feature feedback & growth recommendations"
            description="Inspect 1–5 star ratings, filter submissions, export formula-safe reports, and run weekly/monthly evidence-based analysis."
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-ur-border bg-ur-surface px-2.5 py-1.5">
            <Download className="h-3.5 w-3.5 text-ur-emerald-text" />
            <select
              aria-label="Export feedback report"
              defaultValue=""
              onChange={(e) => {
                const v = e.target.value;
                if (!v) return;
                const [targetPeriod, fmt] = v.split(":");
                if (targetPeriod && (fmt === "csv" || fmt === "xlsx")) {
                  triggerExport(targetPeriod, fmt);
                }
                e.target.value = "";
              }}
              className="bg-transparent text-xs font-semibold text-ur-ink focus:outline-none"
            >
              <option value="">Export feedback...</option>
              <option value="all:csv">Immediate / Filtered (CSV)</option>
              <option value="this_week:csv">Current week (CSV)</option>
              <option value="last_week:csv">Previous week (CSV)</option>
              <option value="this_month:csv">Current month (CSV)</option>
              <option value="last_month:csv">Previous month (CSV)</option>
              <option value="custom:csv">Custom date range (CSV)</option>
            </select>
          </div>
          <Button size="sm" disabled={analyzing} onClick={() => void generateReport("weekly")}>
            {analyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            Analyse weekly
          </Button>
          <Button size="sm" variant="outline" disabled={analyzing} onClick={() => void generateReport("monthly")}>
            Analyse monthly
          </Button>
        </div>
      </div>

      {notice && (
        <p className="flex items-center gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </p>
      )}

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Submissions</p><p className="font-display text-2xl font-bold">{analysis?.sampleSize ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Average Rating</p><p className="font-display text-2xl font-bold">{analysis?.averageRating ?? "—"} / 5</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Median Rating</p><p className="font-display text-2xl font-bold">{analysis?.medianRating ?? "—"} / 5</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-ur-slate">Sample Status</p><p className="font-display text-sm font-bold pt-1">{analysis?.insufficientData ? "Small sample" : "Statistically usable"}</p></CardContent></Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2.5 p-4 text-xs">
          <select value={period} onChange={(e) => setPeriod(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5">
            <option value="all">All time</option>
            <option value="this_week">Current week</option>
            <option value="last_week">Previous week</option>
            <option value="this_month">Current month</option>
            <option value="last_month">Previous month</option>
            <option value="custom">Custom range</option>
          </select>
          {period === "custom" && (
            <>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5" />
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5" />
            </>
          )}
          <select value={feature} onChange={(e) => setFeature(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5">
            <option value="">All features</option>
            {featureList.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select value={rating} onChange={(e) => setRating(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5">
            <option value="">Any star rating</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={String(n)}>{n} star{n === 1 ? "" : "s"}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5">
            <option value="">Any status</option>
            <option value="new">New</option>
            <option value="reviewed">Reviewed</option>
            <option value="actioned">Actioned</option>
          </select>
        </CardContent>
      </Card>

      {/* Live Critical Analysis */}
      {analysis && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Evidence-based summary &amp; recommendations</CardTitle>
            <CardDescription>{analysis.summary}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-2">
              {[5, 4, 3, 2, 1].map((n) => (
                <Badge key={n} variant="neutral">
                  {n}★: {analysis.distribution[n] ?? 0}
                </Badge>
              ))}
            </div>
            <ul className="list-disc space-y-1 pl-5 text-ur-ink">
              {analysis.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Historical Weekly/Monthly Reports */}
      {reports.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Saved intelligence reports</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {reports.map((r) => (
              <div key={r.id} className="rounded-xl bg-ur-canvas p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold capitalize text-ur-ink">
                    {r.period_type} report ({r.period_start} → {r.period_end})
                  </span>
                  <Badge variant="neutral">{r.generation_status}</Badge>
                </div>
                <p className="mt-1 text-ur-slate">{r.summary}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Individual Submissions */}
      <Card>
        <CardHeader><CardTitle className="text-base">Submissions ({submissions.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {loading ? (
            <p className="py-6 text-center text-ur-slate">Loading feedback...</p>
          ) : submissions.length === 0 ? (
            <p className="py-6 text-center text-ur-slate">No feedback matches your selected filters.</p>
          ) : (
            submissions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-ur-border bg-ur-canvas p-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="forest">{s.feature_area}</Badge>
                    {s.rating ? (
                      <span className="inline-flex items-center gap-0.5 font-semibold text-ur-amber">
                        <Star className="h-3.5 w-3.5 fill-ur-amber" /> {s.rating}/5
                      </span>
                    ) : null}
                    <Badge variant="neutral">{s.ai_category}</Badge>
                    <Badge variant="neutral">{s.status ?? "new"}</Badge>
                  </div>
                  <p className="text-ur-ink">{s.comment || "(No written comment)"}</p>
                  <p className="text-[11px] text-ur-slate">{new Date(s.created_at).toLocaleString()}</p>
                </div>
                <div className="flex gap-1.5">
                  {s.status !== "reviewed" && s.status !== "actioned" && (
                    <Button size="sm" variant="outline" onClick={() => void updateStatus(s.id, "reviewed")}>
                      Mark reviewed
                    </Button>
                  )}
                  {s.status !== "actioned" && (
                    <Button size="sm" onClick={() => void updateStatus(s.id, "actioned")}>
                      Actioned
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
