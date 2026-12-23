"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TrustIssue {
  id: string;
  issue_type: string;
  severity: "high" | "medium" | "low";
  title: string;
  explanation: string;
  flagged_text: string | null;
  suggested_correction: string | null;
  resolution: "open" | "accepted" | "rejected" | "resolved_manual";
}

interface TrustReport {
  id: string;
  status: string;
  open_high_count: number;
  trustcheck_issues?: TrustIssue[];
}

export function TrustCheckPanel({
  resumeId,
  initialReport,
}: {
  resumeId: string;
  initialReport: TrustReport | null;
}) {
  const [report, setReport] = React.useState<TrustReport | null>(initialReport);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setReport(initialReport);
  }, [initialReport]);

  async function runAudit() {
    setError(null);
    setRunning(true);
    try {
      const res = await fetch(`/api/v1/resumes/${resumeId}/trustcheck`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "TrustCheck failed.");
      setReport(json.data.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : "TrustCheck failed.");
    } finally {
      setRunning(false);
    }
  }

  async function resolveIssue(issueId: string, resolution: "accepted" | "rejected") {
    const res = await fetch(`/api/v1/trustcheck/issues/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resolution }),
    });
    if (!res.ok) return;
    setReport((prev) =>
      prev
        ? {
            ...prev,
            trustcheck_issues: (prev.trustcheck_issues ?? []).map((i) =>
              i.id === issueId ? { ...i, resolution } : i
            ),
          }
        : prev
    );
  }

  const issues = report?.trustcheck_issues ?? [];

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <ShieldCheck className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
            TrustCheck Credibility Review
          </CardTitle>
          <Button size="sm" variant="outline" onClick={runAudit} disabled={running}>
            {running && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Run TrustCheck
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {error && <p className="text-[var(--ur-rose-text)]">{error}</p>}
        {!report ? (
          <p className="text-ur-slate">
            Run TrustCheck before exporting to spot contradictory dates, duplicate bullets,
            vague claims, unverified credentials, or unsupported statements.
          </p>
        ) : issues.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg bg-[var(--ur-emerald-bg)] p-3 text-ur-emerald-text">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>No credibility or consistency issues flagged.</span>
          </div>
        ) : (
          issues.map((issue) => (
            <div
              key={issue.id}
              className="space-y-2 rounded-xl border border-ur-border bg-ur-canvas p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-ur-ink">{issue.title}</span>
                <div className="flex items-center gap-1.5">
                  <Badge
                    variant={
                      issue.severity === "high"
                        ? "rose"
                        : issue.severity === "medium"
                          ? "amber"
                          : "neutral"
                    }
                  >
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    {issue.severity}
                  </Badge>
                  {issue.resolution !== "open" && (
                    <Badge variant="emerald">{issue.resolution}</Badge>
                  )}
                </div>
              </div>
              <p className="text-ur-slate">{issue.explanation}</p>
              {issue.flagged_text && (
                <p className="rounded border border-ur-border bg-ur-surface px-2.5 py-1.5 italic text-ur-ink">
                  “{issue.flagged_text}”
                </p>
              )}
              {issue.suggested_correction && (
                <p className="text-ur-emerald-text">
                  <strong>Suggestion:</strong> {issue.suggested_correction}
                </p>
              )}
              {issue.resolution === "open" && (
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => resolveIssue(issue.id, "accepted")}
                  >
                    Mark reviewed
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => resolveIssue(issue.id, "rejected")}
                  >
                    Dismiss
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
