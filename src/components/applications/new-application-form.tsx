"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { REGION_CONFIGS, REGION_LIST } from "@/lib/regional/regions";
import type { ExperienceLevel, RegionCode } from "@/types/domain";

export function NewApplicationForm({
  defaultRegion = "GB",
}: {
  defaultRegion?: RegionCode;
}) {
  const router = useRouter();
  const [jobTitle, setJobTitle] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [jobUrl, setJobUrl] = React.useState("");
  const [targetRegion, setTargetRegion] = React.useState<RegionCode>(defaultRegion);
  const [experienceLevel, setExperienceLevel] = React.useState<ExperienceLevel | "">("");
  const [jobDescription, setJobDescription] = React.useState("");
  const [autoAnalyze, setAutoAnalyze] = React.useState(true);
  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const region = REGION_CONFIGS[targetRegion];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (jobTitle.trim().length < 2) {
      setError("Please enter a job title.");
      return;
    }

    setSubmitting(true);
    setStatusMsg("Creating independent application workspace...");

    try {
      const res = await fetch("/api/v1/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle: jobTitle.trim(),
          companyName: companyName.trim() || null,
          jobUrl: jobUrl.trim() || null,
          targetRegion,
          experienceLevel: experienceLevel || null,
          jobDescription: jobDescription.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message ?? "Could not create application.");
      }

      const appId = json.data.application.id as string;

      if (autoAnalyze && jobDescription.trim().length >= 40) {
        setStatusMsg("Extracting essential and desirable requirements...");
        await fetch(`/api/v1/applications/${appId}/analyze-job`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ replaceExisting: true }),
        }).catch(() => null);
      }

      router.push(`/applications/${appId}/job-match`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create application.");
      setStatusMsg(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>Role details</CardTitle>
        <CardDescription>
          This application retains its own job description, target region, evidence matches,
          resume versions, and interview history.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="job-title" className="text-sm font-medium text-ur-ink">
                Job title
              </label>
              <input
                id="job-title"
                type="text"
                required
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                placeholder="e.g. Service Desk Analyst"
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="company" className="text-sm font-medium text-ur-ink">
                Company (optional)
              </label>
              <input
                id="company"
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Northbridge Systems"
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="region" className="text-sm font-medium text-ur-ink">
                Target employment region
              </label>
              <select
                id="region"
                value={targetRegion}
                onChange={(e) => setTargetRegion(e.target.value as RegionCode)}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
              >
                {REGION_LIST.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.docTerm} · {r.paperSize})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-ur-slate">
                Guidance: {region.spellingLocale}, {region.dateFormat},{" "}
                {region.recommendedPages.entry}–{region.recommendedPages.experienced} pages
              </p>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="exp-level" className="text-sm font-medium text-ur-ink">
                Experience level (optional)
              </label>
              <select
                id="exp-level"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel | "")}
                className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
              >
                <option value="">Not specified</option>
                <option value="student_graduate">Student / Graduate</option>
                <option value="entry">Entry level</option>
                <option value="mid">Mid level</option>
                <option value="senior">Senior</option>
                <option value="lead_manager">Lead / Manager</option>
                <option value="executive">Executive</option>
                <option value="career_changer">Career changer</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="job-url" className="text-sm font-medium text-ur-ink">
              Job link (optional)
            </label>
            <input
              id="job-url"
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="https://..."
              className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="jd" className="text-sm font-medium text-ur-ink">
              Job description
            </label>
            <textarea
              id="jd"
              rows={8}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste the full vacancy description here..."
              className="w-full rounded-[10px] border border-ur-border bg-ur-surface p-3 text-sm focus:border-ur-emerald focus:outline-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm text-ur-ink">
            <input
              type="checkbox"
              checked={autoAnalyze}
              onChange={(e) => setAutoAnalyze(e.target.checked)}
              className="h-4 w-4 accent-ur-forest"
            />
            Automatically extract requirements right after saving
          </label>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
              {submitting ? statusMsg ?? "Saving..." : "Create & open Job Match"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
