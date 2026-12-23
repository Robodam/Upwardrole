import Link from "next/link";
import { ArrowRight, Globe2, ShieldCheck, Sparkles, Target } from "lucide-react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-5xl space-y-12 px-5 py-16 sm:px-6">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            About UpwardRole
          </p>
          <h1 className="font-display text-4xl font-bold tracking-tight">
            Honest career technology built to make your potential visible.
          </h1>
          <p className="text-base leading-relaxed text-ur-slate">
            Conventional resume builders focus on templates and generic keyword stuffing.
            UpwardRole connects a reusable Career Profile, regional CV conventions, traceable
            evidence matching, TrustCheck auditing, sponsorship-aware job discovery, and mock
            interview practice into one calm workspace.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {[
            {
              icon: ShieldCheck,
              title: "Zero-fabrication principle",
              body: "We never invent employers, credentials, dates, or numerical results. Every claim links back to user-confirmed facts.",
            },
            {
              icon: Globe2,
              title: "Built for global mobility",
              body: "Configurable conventions across 9 initial employment regions so international applicants never start over.",
            },
            {
              icon: Target,
              title: "Transparent matching",
              body: "Job match scores and ATS estimates explain the evidence behind every rating — never deceptive pass guarantees.",
            },
            {
              icon: Sparkles,
              title: "You stay in control",
              body: "AI suggestions are staged as proposals you review, edit, approve, or dismiss. Nothing silently overwrites your CV.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <CardHeader className="space-y-2">
                  <Icon className="h-5 w-5 text-ur-emerald-text" aria-hidden="true" />
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <CardDescription>{item.body}</CardDescription>
                </CardHeader>
              </Card>
            );
          })}
        </div>

        <Button size="lg" asChild>
          <Link href="/signup">
            Create your free workspace
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </main>
      <SiteFooter />
    </div>
  );
}
