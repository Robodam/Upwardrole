import { Mail, MessageSquare, Building2 } from "lucide-react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-5xl space-y-10 px-5 py-16 sm:px-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            Contact Us
          </p>
          <h1 className="font-display text-4xl font-bold tracking-tight">
            We’re here to help.
          </h1>
          <p className="text-sm text-ur-slate sm:text-base">
            Questions about accounts, employer listings, university partnerships, or privacy?
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: Mail, title: "General Support", detail: "support@upwardrole.com" },
            { icon: Building2, title: "Employers & Sponsors", detail: "employers@upwardrole.com" },
            { icon: MessageSquare, title: "University Partnerships", detail: "partnerships@upwardrole.com" },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <Card key={c.title}>
                <CardHeader>
                  <Icon className="h-5 w-5 text-ur-emerald-text" aria-hidden="true" />
                  <CardTitle className="text-base">{c.title}</CardTitle>
                  <CardDescription>{c.detail}</CardDescription>
                </CardHeader>
                <CardContent className="text-xs text-ur-slate">
                  Configure your live support mailbox before public launch.
                </CardContent>
              </Card>
            );
          })}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
