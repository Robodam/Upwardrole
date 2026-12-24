"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { REGION_LIST } from "@/lib/regional/regions";

export default function PostJobPage() {
  const router = useRouter();
  const [jobTitle, setJobTitle] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [region, setRegion] = React.useState("GB");
  const [workMode, setWorkMode] = React.useState("hybrid");
  const [employmentType, setEmploymentType] = React.useState("full_time");
  const [salaryPeriod, setSalaryPeriod] = React.useState<"annual" | "hourly">("annual");
  const [salaryMin, setSalaryMin] = React.useState("");
  const [salaryMax, setSalaryMax] = React.useState("");
  const [skills, setSkills] = React.useState("");
  const [sponsorshipDeclared, setSponsorshipDeclared] = React.useState("unknown");
  const [externalApplyUrl, setExternalApplyUrl] = React.useState("");
  const [jobDescription, setJobDescription] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [created, setCreated] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/v1/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobTitle,
          companyName,
          location,
          region,
          workMode,
          employmentType,
          salaryPeriod,
          salaryMin: salaryMin.trim() !== "" ? Number(salaryMin) : null,
          salaryMax: salaryMax.trim() !== "" ? Number(salaryMax) : null,
          requiredSkills: skills
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          sponsorshipDeclared,
          externalApplyUrl: externalApplyUrl.trim() || null,
          applicationMethod: externalApplyUrl.trim() ? "linkedin" : "direct",
          jobDescription,
        }),
      });
      if (res.status === 401) {
        router.push("/login?next=/jobs/post");
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not publish vacancy.");
      setCreated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish vacancy.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-3xl px-5 py-12 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Publish a job vacancy</CardTitle>
            <CardDescription>
              Employer-declared sponsor status is labelled honestly as{" "}
              <em>Employer-reported</em> until independently verified against official registers.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {created ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-4 text-sm text-ur-emerald-text">
                  <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>Vacancy published to the UpwardRole Job Marketplace.</span>
                </div>
                <Button asChild>
                  <Link href="/jobs">View Job Marketplace</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <p
                    role="alert"
                    className="flex items-center gap-2 rounded-xl bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Job title"
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  />
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Company name"
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  />
                  <input
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Location (e.g. Manchester, UK)"
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  />
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  >
                    {REGION_LIST.map((r) => (
                      <option key={r.code} value={r.code}>{r.name}</option>
                    ))}
                  </select>
                  <select
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value)}
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  >
                    <option value="hybrid">Hybrid</option>
                    <option value="remote">Remote</option>
                    <option value="onsite">Onsite</option>
                  </select>
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  >
                    <option value="full_time">Full-time</option>
                    <option value="part_time">Part-time</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                    <option value="apprenticeship">Apprenticeship</option>
                  </select>
                  <select
                    value={salaryPeriod}
                    onChange={(e) =>
                      setSalaryPeriod(e.target.value as "annual" | "hourly")
                    }
                    aria-label="Pay period"
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm sm:col-span-2"
                  >
                    <option value="annual">Annual salary (GBP / year)</option>
                    <option value="hourly">Hourly rate (GBP / hour — decimals supported)</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={salaryMin}
                    onChange={(e) => setSalaryMin(e.target.value)}
                    placeholder={
                      salaryPeriod === "hourly"
                        ? "Min hourly rate (e.g. 11.50)"
                        : "Salary min (GBP / year)"
                    }
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={salaryMax}
                    onChange={(e) => setSalaryMax(e.target.value)}
                    placeholder={
                      salaryPeriod === "hourly"
                        ? "Max hourly rate (e.g. 13.20)"
                        : "Salary max (GBP / year)"
                    }
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-ur-ink">
                    Does this company hold a UK Skilled Worker sponsor licence?
                  </label>
                  <select
                    value={sponsorshipDeclared}
                    onChange={(e) => setSponsorshipDeclared(e.target.value)}
                    className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  >
                    <option value="unknown">Unknown</option>
                    <option value="yes">Yes (displayed as Employer-reported until verified)</option>
                    <option value="no">No</option>
                    <option value="not_verified">Not verified</option>
                  </select>
                </div>

                <input
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="Required skills (comma-separated, e.g. SQL, TypeScript, Incident Triage)"
                  className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                />
                <input
                  type="url"
                  value={externalApplyUrl}
                  onChange={(e) => setExternalApplyUrl(e.target.value)}
                  placeholder="Optional LinkedIn / external application URL"
                  className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                />
                <textarea
                  required
                  minLength={30}
                  rows={6}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Full job description and key responsibilities..."
                  className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm"
                />
                <Button type="submit" disabled={busy}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Publish vacancy
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}
