import Link from "next/link";
import { ArrowRight, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SponsorshipPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-5xl space-y-10 px-5 py-16 sm:px-6">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            Sponsorship Transparency
          </p>
          <h1 className="font-display text-4xl font-bold tracking-tight">
            UK Skilled Worker sponsorship clarity — without misleading claims.
          </h1>
          <p className="text-base leading-relaxed text-ur-slate">
            UpwardRole distinguishes verified sponsor records from employer-reported declarations.
            Holding a sponsor licence does not automatically mean every individual role qualifies
            for visa sponsorship.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <Badge variant="emerald" className="w-fit">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Verified sponsor
              </Badge>
              <CardTitle className="text-base">Cross-checked licence record</CardTitle>
              <CardDescription>
                Company name matched with verification source and timestamp against the official
                Register of Licensed Sponsors.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <Badge variant="amber" className="w-fit">
                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                Employer-reported sponsor
              </Badge>
              <CardTitle className="text-base">Pending independent check</CardTitle>
              <CardDescription>
                Declared by the employer on posting. Applicants should verify current status before
                applying.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="space-y-1">
              <p className="font-display text-base font-semibold text-ur-ink">
                Official Government Register
              </p>
              <p className="text-xs text-ur-slate">
                Always confirm active sponsor status and individual role eligibility directly on GOV.UK.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild>
                <a
                  href="https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open GOV.UK Register
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </Button>
              <Button asChild>
                <Link href="/jobs?sponsorship=licensed">
                  Browse roles
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
      <SiteFooter />
    </div>
  );
}
