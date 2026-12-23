import Link from "next/link";
import { ArrowRight, BookOpen, Globe2, MessageSquareText, ShieldCheck } from "lucide-react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const GUIDES = [
  {
    icon: Globe2,
    tag: "Regional Guides",
    title: "UK CV vs US & Canadian Resume conventions",
    desc: "Paper size (A4 vs Letter), spelling (en-GB vs en-US/CA), page counts, and personal detail norms.",
    href: "/templates",
  },
  {
    icon: ShieldCheck,
    tag: "Credibility",
    title: "Avoiding vague claims & unsupported ATS keyword stuffing",
    desc: "How to evidence transferable experience clearly without fabricating metrics or roles.",
    href: "/signup",
  },
  {
    icon: MessageSquareText,
    tag: "Interviews",
    title: "Structuring behavioural answers with STAR",
    desc: "Turn real situations into concise Situation, Task, Action, and Result stories.",
    href: "/interview-coach",
  },
  {
    icon: BookOpen,
    tag: "Career Changers",
    title: "Translating transferable skills across industries",
    desc: "Practical frameworks for moving from hospitality, retail, or operations into tech.",
    href: "/jobs",
  },
];

export default function ResourcesPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-6xl space-y-10 px-5 py-16 sm:px-6">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            Career Resources
          </p>
          <h1 className="font-display text-4xl font-bold tracking-tight">
            Practical guides for clearer applications.
          </h1>
          <p className="text-sm text-ur-slate sm:text-base">
            Actionable guidance covering regional CV expectations, honest ATS alignment, and
            structured interview practice.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {GUIDES.map((g) => {
            const Icon = g.icon;
            return (
              <Card key={g.title} className="transition-colors hover:border-ur-emerald/45">
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-ur-emerald-text" aria-hidden="true" />
                    <Badge variant="neutral">{g.tag}</Badge>
                  </div>
                  <CardTitle className="text-base">{g.title}</CardTitle>
                  <CardDescription>{g.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Link
                    href={g.href}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-ur-forest hover:underline"
                  >
                    Explore
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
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
