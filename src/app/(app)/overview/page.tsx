import Link from "next/link";
import { ArrowRight, Briefcase, FileText, MessageSquareText, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AnimatedCard,
  AnimatedCounter,
  ProgressBar,
} from "@/components/motion/motion-primitives";
import { createClient } from "@/lib/supabase/server";

export default async function OverviewPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let applicationsCount = 0;
  let resumesCount = 0;
  let interviewsCount = 0;
  let completeness = 0;
  let onboardingCompleted = true;
  let displayName = "";
  let recentApps: Array<{
    id: string;
    job_title: string;
    company_name: string | null;
    status: string;
    target_region: string;
    last_activity_at: string;
  }> = [];

  if (user) {
    const [appsRes, resumesRes, interviewsRes, careerRes, profileRes, recentRes] =
      await Promise.all([
        supabase
          .from("applications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .neq("status", "archived"),
        supabase
          .from("resumes")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("interview_sessions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id),
        supabase
          .from("career_profiles")
          .select("completeness_score")
          .eq("user_id", user.id)
          .single(),
        supabase
          .from("profiles")
          .select("full_name, onboarding_completed")
          .eq("id", user.id)
          .single(),
        supabase
          .from("applications")
          .select("id, job_title, company_name, status, target_region, last_activity_at")
          .eq("user_id", user.id)
          .order("last_activity_at", { ascending: false })
          .limit(5),
      ]);

    applicationsCount = appsRes.count ?? 0;
    resumesCount = resumesRes.count ?? 0;
    interviewsCount = interviewsRes.count ?? 0;
    completeness = careerRes.data?.completeness_score ?? 0;
    onboardingCompleted = profileRes.data?.onboarding_completed ?? false;
    displayName =
      profileRes.data?.full_name?.split(" ")[0] ||
      user.user_metadata?.full_name?.split?.(" ")?.[0] ||
      "";
    recentApps = recentRes.data ?? [];
  }

  const nextAction = !onboardingCompleted
    ? {
        badge: "Quick setup",
        title: "Finish your onboarding preferences",
        body: "Set your current country, target region, and experience level so UpwardRole tailors guidance from the start.",
        href: "/onboarding",
        cta: "Complete onboarding",
      }
    : completeness < 60
      ? {
          badge: "Your next best step",
          title: `Complete your Career Profile (${completeness}%)`,
          body: "Add your employment history, skills, education, and achievements once so every future job match is backed by confirmed evidence.",
          href: "/career-profile",
          cta: "Open Career Profile",
        }
      : {
          badge: "Your next best step",
          title: "Create a tailored job application",
          body: "Paste a real job description to extract requirements, match confirmed evidence, and generate an ATS-conscious CV.",
          href: "/applications/new",
          cta: "Create an application",
        };

  return (
    <div className="space-y-6">
      {/* Elevated calm forest welcome banner */}
      <section className="ur-hero-forest-panel relative overflow-hidden rounded-2xl p-6 text-white shadow-[0_14px_34px_rgba(23,76,60,0.18)] sm:p-7">
        <svg
          aria-hidden="true"
          viewBox="0 0 360 160"
          fill="none"
          className="pointer-events-none absolute right-0 bottom-0 h-40 w-80 opacity-20"
        >
          <path
            d="M10 150C90 120 150 65 230 50C285 40 315 20 350 10"
            stroke="#C7E7A5"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-ur-lime">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Overview
            </span>
            <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {displayName ? `Welcome back, ${displayName}` : "Ready for your next move"}
            </h1>
            <p className="max-w-xl text-sm text-white/80">
              Organise your genuine experience once, then tailor independent applications with
              clarity and evidence.
            </p>
          </div>
          <Button
            asChild
            className="shrink-0 bg-ur-lime text-[#17251F] hover:bg-[#b8df90] dark:text-[#17251F]"
          >
            <Link href="/applications/new">
              Create an application
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Active applications", value: applicationsCount, icon: Briefcase },
          { label: "CVs created", value: resumesCount, icon: FileText },
          { label: "Interview sessions", value: interviewsCount, icon: MessageSquareText },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <AnimatedCard key={metric.label}>
              <Card className="h-full transition-colors hover:border-ur-emerald/45">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs font-medium text-ur-slate">{metric.label}</p>
                    <p className="mt-1 font-display text-3xl font-bold text-ur-ink">
                      <AnimatedCounter value={metric.value} />
                    </p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                </CardContent>
              </Card>
            </AnimatedCard>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <Badge variant="emerald" className="w-fit">
              {nextAction.badge}
            </Badge>
            <CardTitle>{nextAction.title}</CardTitle>
            <CardDescription>{nextAction.body}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href={nextAction.href}>
                {nextAction.cta}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/templates">Explore templates</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/settings/regional">Regional preferences</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
              <CardTitle className="text-base">Career Profile health</CardTitle>
            </div>
            <CardDescription>
              <AnimatedCounter value={completeness} suffix="% complete" />
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <ProgressBar value={completeness} />
            <Button variant="outline" size="sm" asChild className="w-full">
              <Link href="/career-profile">Update profile</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {recentApps.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent applications</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-ur-border p-0">
            {recentApps.map((app) => (
              <Link
                key={app.id}
                href={`/applications/${app.id}/job-match`}
                className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 text-sm transition-colors hover:bg-ur-canvas"
              >
                <div>
                  <p className="font-medium text-ur-ink">{app.job_title}</p>
                  <p className="text-xs text-ur-slate">
                    {app.company_name || "Company not specified"} · {app.target_region}
                  </p>
                </div>
                <Badge variant="neutral">{app.status.replace(/_/g, " ")}</Badge>
              </Link>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
