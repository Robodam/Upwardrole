"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { REGION_LIST } from "@/lib/regional/regions";

export default function EditJobPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const vacancyId = params?.id;

  const [loading, setLoading] = React.useState(true);
  const [forbidden, setForbidden] = React.useState(false);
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
  const [deleting, setDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    if (!vacancyId) return;
    setLoading(true);
    fetch(`/api/v1/jobs/${vacancyId}`)
      .then(async (res) => {
        if (!res.ok) {
          setError("This job vacancy could not be found.");
          return;
        }
        const json = await res.json();
        const v = json.data?.vacancy;
        if (!v) {
          setError("This job vacancy could not be found.");
          return;
        }
        if (!v.canEdit) {
          setForbidden(true);
          return;
        }

        setJobTitle(v.job_title ?? "");
        setCompanyName(v.company_name ?? "");
        setLocation(v.location ?? "");
        setRegion(v.region ?? "GB");
        setWorkMode(v.work_mode ?? "hybrid");
        setEmploymentType(v.employment_type ?? "full_time");
        setSponsorshipDeclared(v.sponsorship_declared ?? "unknown");
        setExternalApplyUrl(v.external_apply_url ?? "");
        setSkills(Array.isArray(v.required_skills) ? v.required_skills.join(", ") : "");

        // Recover exact decimal hourly range if stored inside the description line
        const rawDesc = String(v.job_description ?? "");
        const rateMatch = rawDesc.match(
          /Pay rate:\s*[A-Z]+\s+(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)(\s+per hour)?/i
        );
        if (rateMatch) {
          setSalaryPeriod(rateMatch[3] ? "hourly" : "annual");
          setSalaryMin(rateMatch[1] ?? "");
          setSalaryMax(rateMatch[2] ?? "");
          setJobDescription(rawDesc.replace(/\n\nPay rate:.*$/i, "").trim());
        } else {
          const isLikelyHourly =
            (v.salary_max ?? v.salary_min ?? 0) > 0 &&
            (v.salary_max ?? v.salary_min ?? 0) <= 250;
          setSalaryPeriod(isLikelyHourly ? "hourly" : "annual");
          setSalaryMin(v.salary_min != null ? String(v.salary_min) : "");
          setSalaryMax(v.salary_max != null ? String(v.salary_max) : "");
          setJobDescription(rawDesc);
        }
      })
      .catch(() => setError("Could not load vacancy details."))
      .finally(() => setLoading(false));
  }, [vacancyId]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!vacancyId) return;
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/jobs/${vacancyId}`, {
        method: "PATCH",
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
        router.push(`/login?next=/jobs/${vacancyId}/edit`);
        return;
      }
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not update vacancy.");
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update vacancy.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!vacancyId) return;
    if (!window.confirm("Permanently delete this job vacancy from the marketplace?")) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/jobs/${vacancyId}`, { method: "DELETE" });
      if (res.status === 401) {
        router.push(`/login?next=/jobs/${vacancyId}/edit`);
        return;
      }
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not delete vacancy.");
      router.replace("/jobs");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete vacancy.");
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-3xl px-5 py-12 sm:px-6">
        <div className="mb-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/jobs">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Job Marketplace
            </Link>
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">Edit job vacancy</CardTitle>
            <CardDescription>
              Only the account that originally published this vacancy can edit or delete it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center gap-2 py-8 text-sm text-ur-slate">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Loading vacancy...
              </div>
            ) : forbidden ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-4 text-sm text-[var(--ur-rose-text)]">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>
                    You don&apos;t have permission to edit this vacancy. Only the user who posted
                    it can make changes.
                  </span>
                </div>
                <Button variant="outline" asChild>
                  <Link href="/jobs">Return to Marketplace</Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                {error && (
                  <p
                    role="alert"
                    className="flex items-center gap-2 rounded-xl bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {error}
                  </p>
                )}
                {saved && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--ur-emerald-bg)] p-3 text-xs text-ur-emerald-text">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Vacancy updated successfully.
                    </span>
                    <Link href="/jobs" className="font-semibold underline underline-offset-4">
                      View on Marketplace
                    </Link>
                  </div>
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
                    placeholder="Location"
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  />
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="h-10 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                  >
                    {REGION_LIST.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.name}
                      </option>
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
                  placeholder="Required skills (comma-separated)"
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

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Button type="submit" disabled={busy || deleting}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Save changes
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={busy || deleting}
                    onClick={handleDelete}
                  >
                    {deleting ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    Delete vacancy
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}
