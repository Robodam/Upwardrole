"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bookmark,
  Briefcase,
  Building2,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressBar } from "@/components/motion/motion-primitives";
import { REGION_LIST } from "@/lib/regional/regions";

interface Vacancy {
  id: string;
  job_title: string;
  company_name: string;
  company_description: string;
  industry: string;
  job_description: string;
  required_skills: string[];
  employment_type: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string;
  location: string;
  region: string;
  work_mode: string;
  deadline: string | null;
  application_method: string;
  external_apply_url: string | null;
  sponsorship_status: string;
  is_sponsored_listing: boolean;
  canEdit?: boolean;
}

interface MatchResult {
  matchScore: number;
  skillsScore: number;
  experienceScore: number;
  qualificationScore: number;
  directionScore: number;
  verdict: string;
  advice: string;
  matchedSkills: string[];
  missingSkills: string[];
  sponsorshipNote: string | null;
}

function SponsorshipBadge({ status }: { status: string }) {
  if (status === "verified_sponsor") {
    return (
      <Badge variant="emerald">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Verified sponsor
      </Badge>
    );
  }
  if (status === "employer_reported") {
    return (
      <Badge variant="amber">
        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
        Employer-reported sponsor
      </Badge>
    );
  }
  return <Badge variant="neutral">Not verified</Badge>;
}

export function JobMarketplace() {
  const [q, setQ] = React.useState("");
  const [region, setRegion] = React.useState("all");
  const [workMode, setWorkMode] = React.useState("all");
  const [sponsorship, setSponsorship] = React.useState("all");
  const [vacancies, setVacancies] = React.useState<Vacancy[]>([]);
  const [savedIds, setSavedIds] = React.useState<Set<string>>(new Set());
  const [loading, setLoading] = React.useState(true);
  const [selected, setSelected] = React.useState<Vacancy | null>(null);
  const [matchResult, setMatchResult] = React.useState<MatchResult | null>(null);
  const [matchBusy, setMatchBusy] = React.useState(false);
  const [coverLetter, setCoverLetter] = React.useState("");
  const [applyBusy, setApplyBusy] = React.useState(false);
  const [applyNotice, setApplyNotice] = React.useState<string | null>(null);
  const [showAlertPrompt, setShowAlertPrompt] = React.useState(false);
  const [alertCreatedMsg, setAlertCreatedMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const fetchJobs = React.useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (region !== "all") params.set("region", region);
      if (workMode !== "all") params.set("workMode", workMode);
      if (sponsorship !== "all") params.set("sponsorship", sponsorship);
      const res = await fetch(`/api/v1/jobs?${params.toString()}`);
      const json = await res.json();
      if (res.ok) {
        setVacancies(json.data.vacancies ?? []);
        setSavedIds(new Set(json.data.savedIds ?? []));
      }
    } finally {
      setLoading(false);
    }
  }, [q, region, workMode, sponsorship]);

  React.useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  async function toggleSave(vacancyId: string) {
    setError(null);
    const res = await fetch(`/api/v1/jobs/${vacancyId}/save`, { method: "POST" });
    if (res.status === 401) {
      setError("Sign in to save jobs to your Opportunity Hub.");
      return;
    }
    const json = await res.json();
    if (res.ok) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (json.data.saved) next.add(vacancyId);
        else next.delete(vacancyId);
        return next;
      });
    }
  }

  async function checkMatch(vacancyId: string) {
    setError(null);
    setMatchBusy(true);
    setMatchResult(null);
    try {
      const res = await fetch(`/api/v1/jobs/${vacancyId}/match`, { method: "POST" });
      if (res.status === 401) {
        throw new Error("Sign in to compare this vacancy against your Career Profile.");
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Match check failed.");
      setMatchResult(json.data.match);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Match failed.");
    } finally {
      setMatchBusy(false);
    }
  }

  async function submitApplication(v: Vacancy, method: "direct" | "linkedin" | "external") {
    setError(null);
    setApplyNotice(null);
    setApplyBusy(true);
    try {
      const res = await fetch(`/api/v1/jobs/${v.id}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationMethod: method,
          coverLetter,
        }),
      });
      if (res.status === 401) {
        throw new Error("Please sign in to apply and track applications.");
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Application failed.");
      setApplyNotice(
        method === "direct"
          ? "Application submitted and recorded in your Opportunity Hub."
          : "Recorded in your Opportunity Hub. Finish applying on the destination link."
      );
      setShowAlertPrompt(true);
      setAlertCreatedMsg(null);
      setCoverLetter("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not apply.");
    } finally {
      setApplyBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Filters & Post Vacancy CTA */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-ur-slate"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search job title, company, or city..."
              className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas pr-3 pl-9 text-sm focus:border-ur-emerald focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              aria-label="Filter by region"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-2.5 text-xs"
            >
              <option value="all">All regions</option>
              {REGION_LIST.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              value={workMode}
              onChange={(e) => setWorkMode(e.target.value)}
              aria-label="Filter by work mode"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-2.5 text-xs"
            >
              <option value="all">Any work mode</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">Onsite</option>
            </select>
            <select
              value={sponsorship}
              onChange={(e) => setSponsorship(e.target.value)}
              aria-label="Filter by sponsorship"
              className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-2.5 text-xs"
            >
              <option value="all">Any sponsorship</option>
              <option value="licensed">Licensed / reported sponsor</option>
              <option value="verified">Verified sponsors only</option>
            </select>
            <Button asChild size="sm" className="h-10">
              <Link href="/jobs/post">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Post a job
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-2xl bg-ur-surface" />
          <div className="h-28 animate-pulse rounded-2xl bg-ur-surface" />
        </div>
      ) : vacancies.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-12 text-center">
            <Briefcase className="h-8 w-8 text-ur-slate" aria-hidden="true" />
            <p className="font-display text-base font-semibold text-ur-ink">
              No published vacancies match your filters yet
            </p>
            <p className="max-w-md text-sm text-ur-slate">
              Are you hiring? Publish a vacancy with transparent sponsorship status so candidates
              can match their verified Career Profile directly.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/jobs/post">Post the first vacancy</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/settings/alerts">Set a Job Alert</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {vacancies.map((v) => {
            const isSaved = savedIds.has(v.id);
            return (
              <Card
                key={v.id}
                className="flex flex-col transition-all hover:border-ur-emerald/45"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {v.is_sponsored_listing && <Badge variant="lime">Sponsored</Badge>}
                        <SponsorshipBadge status={v.sponsorship_status} />
                      </div>
                      <CardTitle className="line-clamp-2 text-base">{v.job_title}</CardTitle>
                      <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {v.company_name}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {v.location} ({v.work_mode})
                        </span>
                      </CardDescription>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {v.canEdit && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-ur-slate hover:text-ur-ink"
                          aria-label="Edit your posted vacancy"
                          title="Edit vacancy"
                          asChild
                        >
                          <Link href={`/jobs/${v.id}/edit`}>
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        aria-label={isSaved ? "Remove saved job" : "Save job"}
                        onClick={() => toggleSave(v.id)}
                      >
                        <Bookmark
                          className={`h-4 w-4 ${isSaved ? "fill-ur-forest text-ur-forest" : "text-ur-slate"}`}
                          aria-hidden="true"
                        />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="mt-auto space-y-3 pt-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <Badge variant="neutral">{v.employment_type.replace(/_/g, " ")}</Badge>
                    {(v.salary_min || v.salary_max) && (
                      <Badge variant="forest">
                        {v.salary_currency} {v.salary_min?.toLocaleString() ?? "?"}–
                        {v.salary_max?.toLocaleString() ?? "?"}
                        {(v.salary_max ?? v.salary_min ?? 0) <= 250 ? "/hr" : ""}
                      </Badge>
                    )}
                    {v.deadline && (
                      <span className="text-ur-slate">Closes {v.deadline}</span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => {
                        setSelected(v);
                        setMatchResult(null);
                        setApplyNotice(null);
                        checkMatch(v.id);
                      }}
                    >
                      View &amp; Match
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Disclaimer */}
      <p className="text-xs leading-relaxed text-ur-slate">
        Sponsorship notice: A sponsor badge reflects licence status only and never guarantees that
        an individual role meets UK Skilled Worker or other immigration requirements. Always verify
        against the official{" "}
        <a
          href="https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-ur-forest underline underline-offset-4"
        >
          UK Register of Licensed Sponsors
        </a>
        .
      </p>

      {/* Vacancy Detail, Compatibility & Apply Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected.job_title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-ur-border p-5">
              <div>
                <div className="mb-1 flex flex-wrap gap-1.5">
                  <SponsorshipBadge status={selected.sponsorship_status} />
                  <Badge variant="neutral">{selected.region}</Badge>
                </div>
                <h2 className="font-display text-xl font-bold text-ur-ink">
                  {selected.job_title}
                </h2>
                <p className="text-xs text-ur-slate">
                  {selected.company_name} · {selected.location} ({selected.work_mode})
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {selected.canEdit && (
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/jobs/${selected.id}/edit`}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Link>
                  </Button>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Close vacancy details"
                  onClick={() => setSelected(null)}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5 text-sm">
              {/* Career Match Breakdown */}
              <div className="rounded-xl border border-ur-border bg-ur-canvas p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-display text-sm font-semibold text-ur-ink">
                    <Sparkles className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
                    Career Match Compatibility
                  </p>
                  {matchResult && (
                    <Badge
                      variant={
                        matchResult.verdict === "strong_match"
                          ? "emerald"
                          : matchResult.verdict === "potential_match"
                            ? "amber"
                            : "neutral"
                      }
                    >
                      {matchResult.matchScore}% · {matchResult.verdict.replace(/_/g, " ")}
                    </Badge>
                  )}
                </div>
                {matchBusy ? (
                  <p className="mt-2 flex items-center gap-2 text-xs text-ur-slate">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Comparing against your Career Profile...
                  </p>
                ) : matchResult ? (
                  <div className="mt-3 space-y-3 text-xs">
                    <p className="text-ur-ink">{matchResult.advice}</p>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {[
                        ["Skills", matchResult.skillsScore],
                        ["Experience", matchResult.experienceScore],
                        ["Qualifications", matchResult.qualificationScore],
                        ["Direction", matchResult.directionScore],
                      ].map(([label, score]) => (
                        <div key={String(label)} className="rounded-lg bg-ur-surface p-2">
                          <p className="text-[10px] text-ur-slate">{label}</p>
                          <p className="font-display font-bold text-ur-ink">{score}%</p>
                          <ProgressBar value={Number(score)} className="mt-1 h-1.5" />
                        </div>
                      ))}
                    </div>
                    {matchResult.sponsorshipNote && (
                      <p className="text-[11px] text-ur-slate">{matchResult.sponsorshipNote}</p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-ur-slate">
                    Sign in to compare this vacancy against your saved Career Profile.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-sm font-semibold text-ur-ink">Description</h3>
                <p className="whitespace-pre-line text-xs leading-relaxed text-ur-slate">
                  {selected.job_description}
                </p>
              </div>

              {applyNotice && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{applyNotice}</span>
                  </div>
                  {showAlertPrompt && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-canvas p-3 text-xs">
                      <span className="font-medium text-ur-ink">
                        Would you like to create a job alert for similar opportunities?
                      </span>
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          onClick={async () => {
                            const res = await fetch("/api/v1/job-alerts", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                name: `${selected.job_title} Alert`,
                                desiredTitle: selected.job_title,
                                industry: selected.industry || null,
                                location: selected.location || null,
                                workModes: [selected.work_mode],
                                minSalary: selected.salary_min ?? null,
                                employmentTypes: [selected.employment_type],
                                sponsorshipOnly:
                                  selected.sponsorship_status === "verified_sponsor" ||
                                  selected.sponsorship_status === "employer_reported",
                                frequency: "daily",
                              }),
                            });
                            if (res.ok) {
                              setAlertCreatedMsg("Daily job alert created for similar roles!");
                              setShowAlertPrompt(false);
                            }
                          }}
                        >
                          Create job alert
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setShowAlertPrompt(false)}
                        >
                          Not now
                        </Button>
                      </div>
                    </div>
                  )}
                  {alertCreatedMsg && (
                    <p className="text-xs font-medium text-ur-emerald-text">{alertCreatedMsg}</p>
                  )}
                </div>
              )}

              <div className="space-y-2 border-t border-ur-border pt-4">
                <label htmlFor="apply-cover" className="text-xs font-semibold text-ur-ink">
                  Cover letter (optional)
                </label>
                <textarea
                  id="apply-cover"
                  rows={3}
                  value={coverLetter}
                  onChange={(e) => setCoverLetter(e.target.value)}
                  placeholder="Write a brief note tailored to this employer..."
                  className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-2.5 text-xs"
                />
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="sm"
                    disabled={applyBusy}
                    onClick={() => submitApplication(selected, "direct")}
                  >
                    {applyBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                    Apply with UpwardRole
                  </Button>
                  {selected.external_apply_url && (
                    <Button size="sm" variant="outline" asChild>
                      <a
                        href={selected.external_apply_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => submitApplication(selected, "linkedin")}
                      >
                        Apply externally / LinkedIn
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
