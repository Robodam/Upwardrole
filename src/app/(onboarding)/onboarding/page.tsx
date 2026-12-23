"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { REGION_LIST } from "@/lib/regional/regions";
import type { ExperienceLevel, RegionCode } from "@/types/domain";

const EXPERIENCE_LEVELS: Array<{ value: ExperienceLevel; label: string }> = [
  { value: "student_graduate", label: "Student / Recent Graduate" },
  { value: "entry", label: "Entry Level (0–2 years)" },
  { value: "mid", label: "Mid Level (2–5 years)" },
  { value: "senior", label: "Senior (5+ years)" },
  { value: "lead_manager", label: "Lead / Manager" },
  { value: "executive", label: "Executive / Director" },
  { value: "career_changer", label: "Career Changer" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = React.useState(1);
  const [currentCountry, setCurrentCountry] = React.useState<RegionCode>("GB");
  const [targetRegion, setTargetRegion] = React.useState<RegionCode>("GB");
  const [industry, setIndustry] = React.useState("");
  const [experienceLevel, setExperienceLevel] =
    React.useState<ExperienceLevel>("mid");
  const [consent, setConsent] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  async function savePreferences(destination: string, markComplete = true) {
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/v1/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentCountry,
          defaultTargetRegion: targetRegion,
          industry: industry.trim() || null,
          experienceLevel,
          aiProcessingConsent: consent,
          onboardingCompleted: markComplete,
          onboardingStep: markComplete ? 3 : step,
        }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        setError(payload?.error?.message ?? "Could not save preferences.");
        return;
      }
      router.push(destination);
      router.refresh();
    } catch {
      setError("Network error while saving preferences. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ur-canvas px-4 py-12">
      <div className="mb-6">
        <Link href="/overview" aria-label="UpwardRole">
          <BrandLogo />
        </Link>
      </div>

      <Card className="w-full max-w-xl">
        <CardHeader>
          <div className="mb-2 flex items-center gap-2">
            {[1, 2, 3].map((dot) => (
              <span
                key={dot}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  dot <= step ? "bg-ur-emerald" : "bg-ur-border"
                }`}
              />
            ))}
          </div>
          <CardTitle>
            {step === 1 && "Where are you applying?"}
            {step === 2 && "Tell us about your career stage"}
            {step === 3 && "Privacy and optional CV import"}
          </CardTitle>
          <CardDescription>
            {step === 1 &&
              "UpwardRole adapts spelling, paper size, and conventions per application — you can always override these later."}
            {step === 2 &&
              "Optional details help tailor suggestions and interview coaching. You can skip anything for now."}
            {step === 3 &&
              "Your data stays private under your account. Start from an existing CV or enter experience manually."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-ur-rose/30 bg-ur-rose-bg p-3 text-xs text-[var(--ur-rose-text)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="current-country" className="text-sm font-medium text-ur-ink">
                  Current country
                </label>
                <select
                  id="current-country"
                  value={currentCountry}
                  onChange={(e) => setCurrentCountry(e.target.value as RegionCode)}
                  className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
                >
                  {REGION_LIST.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="target-region" className="text-sm font-medium text-ur-ink">
                  Default target employment region
                </label>
                <select
                  id="target-region"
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
              </div>
              <div className="flex items-center justify-between pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => savePreferences("/overview", true)}
                  disabled={saving}
                >
                  Skip for now
                </Button>
                <Button type="button" onClick={() => setStep(2)}>
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="industry" className="text-sm font-medium text-ur-ink">
                  Target industry (optional)
                </label>
                <input
                  id="industry"
                  type="text"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. Software Engineering, Customer Operations, Finance"
                  className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="experience-level" className="text-sm font-medium text-ur-ink">
                  Experience level
                </label>
                <select
                  id="experience-level"
                  value={experienceLevel}
                  onChange={(e) =>
                    setExperienceLevel(e.target.value as ExperienceLevel)
                  }
                  className="h-10 w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 text-sm focus:border-ur-emerald focus:outline-none"
                >
                  {EXPERIENCE_LEVELS.map((lvl) => (
                    <option key={lvl.value} value={lvl.value}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center justify-between pt-2">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button type="button" onClick={() => setStep(3)}>
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-xl border border-ur-border bg-ur-canvas p-3.5 text-sm text-ur-slate">
                <ShieldCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-ur-emerald-text"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="font-medium text-ur-ink">AI processing transparency</p>
                  <p className="text-xs leading-relaxed">
                    When you request extraction, matching, rewriting, or coaching, only the
                    relevant text is sent securely to our server-side AI provider. You review
                    and approve every suggestion before it becomes confirmed experience.
                  </p>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-ur-ink">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 accent-ur-forest"
                />
                <span>
                  I understand UpwardRole processes my submitted CV and job descriptions to
                  generate suggestions under my control.
                </span>
              </label>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(2)}>
                  Back
                </Button>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={saving}
                    onClick={() => savePreferences("/overview", true)}
                  >
                    Go to dashboard
                  </Button>
                  <Button
                    type="button"
                    disabled={saving}
                    onClick={() => savePreferences("/career-profile?import=1", true)}
                  >
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    Upload existing CV
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
