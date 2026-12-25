import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function TransparencyCentrePage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-5xl space-y-6 px-5 py-12 sm:px-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            Trust &amp; Safety
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            UpwardRole Transparency Centre
          </h1>
          <p className="max-w-2xl text-sm text-ur-slate sm:text-base">
            How we moderate content, label sponsored ads, verify AI output honesty, handle
            security incidents, and protect user data under GDPR.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {[
            {
              title: "AI Usage & Anti-Fabrication",
              body: "UpwardRole never invents employers, dates, qualifications, or metrics. Suggestions stay clearly labelled until you approve them.",
            },
            {
              title: "Advertising Transparency",
              body: "Every promoted vacancy and campaign is visibly labelled Sponsored. Paid promotions are never disguised as organic posts.",
            },
            {
              title: "Moderation & Appeals",
              body: "Reported posts, jobs, ads, messages, and profiles enter our RBAC-protected moderation queue with immutable audit logging.",
            },
            {
              title: "UK Sponsorship Accuracy",
              body: "Employer-declared sponsor licence statuses are labelled Employer-reported until verified against official registers.",
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardHeader><CardTitle className="text-base">{item.title}</CardTitle></CardHeader>
              <CardContent className="text-sm text-ur-slate">{item.body}</CardContent>
            </Card>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
