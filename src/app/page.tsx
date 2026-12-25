import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Database,
  FileCheck2,
  FileText,
  Globe2,
  KeyRound,
  Lock,
  MessageSquareText,
  Quote,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
} from "lucide-react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { ProductShowcase } from "@/components/marketing/product-showcase";
import { FaqSection } from "@/components/marketing/faq-section";
import { SiteFooter } from "@/components/marketing/site-footer";
import {
  AnimatedCard,
  ProgressBar,
  ScrollReveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/motion/motion-primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const REGIONS = ["UK", "US", "Canada", "Australia", "Ireland", "Nigeria", "Germany", "France", "Netherlands"];

const FEATURES = [
  {
    icon: UserRound,
    title: "Reusable Career Profile",
    body: "Store roles, achievements, skills, education, certifications, projects, and volunteering once. Clearly distinguishes confirmed facts from AI suggestions.",
    tag: "Source of truth",
  },
  {
    icon: Target,
    title: "Evidence Matcher",
    body: "Links job requirements straight to supporting profile items — labelling Demonstrated, Transferable, Needs evidence, and Not found.",
    tag: "Zero fabrication",
  },
  {
    icon: FileText,
    title: "Resume Studio & Exports",
    body: "Live document preview driven by a shared AST across 5 ATS-conscious templates. Switch layouts, save versions, and export PDF or DOCX.",
    tag: "PDF + DOCX",
  },
  {
    icon: ShieldCheck,
    title: "TrustCheck Review",
    body: "Flags contradictory dates, duplicate bullets, vague phrasing, repeated verbs, and unverified credentials before export.",
    tag: "Credibility",
  },
  {
    icon: Globe2,
    title: "Regional Preferences Engine",
    body: "Set your country, language, currency, timezone, date/time format, and target CV rules independently of your browser locale.",
    tag: "Global",
  },
  {
    icon: MessageSquareText,
    title: "UR Coach & Live Calls",
    body: "Practise interviews with STAR feedback, message connections with emojis, stickers & reactions, start 1:1 or group audio/video calls, and lean on UR Coach everywhere.",
    tag: "Connected",
  },
];

const STEPS = [
  {
    step: "01",
    icon: UserRound,
    title: "Build your Career Profile",
    body: "Enter experience once or upload a PDF/DOCX. Extracted items wait for your approval.",
  },
  {
    step: "02",
    icon: Target,
    title: "Discover your Job Match",
    body: "Paste a vacancy to see supported requirements, transferable strengths, and honest gaps.",
  },
  {
    step: "03",
    icon: FileCheck2,
    title: "Create an Optimised CV",
    body: "Tailor inside Resume Studio with regional standards, live ATS checks, and TrustCheck.",
  },
  {
    step: "04",
    icon: MessageSquareText,
    title: "Network, Share & Protect",
    body: "Control likes, comments, reshares, and calls on your own content while connecting through a safe, moderated platform.",
  },
];

const TESTIMONIALS = [
  {
    quote:
      "Switching from a UK CV to a Canadian resume used to mean maintaining messy duplicate Word files. Now I keep one profile and tailor cleanly per role.",
    name: "Grace O.",
    role: "International Applicant · UK → Canada",
    label: "Illustrative beta scenario",
  },
  {
    quote:
      "Moving from hospitality into IT felt daunting until Evidence Matcher showed how my triage, scheduling, and training experience actually transfers honestly.",
    name: "Daniel B.",
    role: "Career Changer · Hospitality → IT",
    label: "Illustrative beta scenario",
  },
  {
    quote:
      "Having TrustCheck flag vague phrases and one-question-at-a-time STAR coaching made my first graduate applications feel far calmer and clearer.",
    name: "Michael P.",
    role: "Recent Graduate · Operations",
    label: "Illustrative beta scenario",
  },
];

export default function LandingPage() {
  return (
    <div id="top" className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />

      <main id="main-content">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="ur-grid-backdrop pointer-events-none absolute inset-0" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-28 right-0 h-[460px] w-[540px] rounded-full bg-ur-emerald/[0.09] blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-28 -left-24 h-[340px] w-[380px] rounded-full bg-ur-lime/[0.2] blur-3xl dark:bg-ur-lime/[0.07]"
          />

          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 pt-14 pb-20 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-10 lg:pt-20 lg:pb-28">
            <div className="ur-animate-up space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-ur-emerald/25 bg-ur-surface px-3.5 py-1.5 text-xs font-medium text-ur-emerald-text shadow-xs">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Build Your Next Move · Make Your Potential Visible
              </div>

              <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-[-0.03em] text-ur-ink sm:text-5xl lg:text-[58px]">
                Your Next Career Move{" "}
                <span className="bg-gradient-to-r from-ur-forest to-ur-emerald bg-clip-text text-transparent">
                  Starts Here.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-ur-slate sm:text-lg">
                Create stronger CVs, discover your professional strengths and prepare for
                opportunities with an AI-powered career platform designed to move you forward.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button size="lg" className="h-12 px-6 shadow-[0_10px_28px_rgba(23,76,60,0.22)]" asChild>
                  <Link href="/signup">
                    Build My CV
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="h-12 bg-ur-surface px-6" asChild>
                  <Link href="#features">Explore Features</Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-ur-slate">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-ur-emerald" aria-hidden="true" />
                  Free to start
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-ur-emerald" aria-hidden="true" />
                  Google, LinkedIn, GitHub or email
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-ur-emerald" aria-hidden="true" />
                  Never fabricates experience
                </span>
              </div>
            </div>

            {/* Floating Hero Product Preview */}
            <div className="ur-animate-up-delay relative lg:col-span-6">
              <div className="ur-animate-float relative rounded-3xl border border-ur-border bg-ur-surface p-3 shadow-[var(--ur-shadow-elevated)]">
                <div className="flex items-center justify-between rounded-t-2xl border border-ur-border bg-ur-surface-muted px-4 py-2.5">
                  <span className="text-xs font-medium text-ur-ink">
                    Resume Studio · Operations Lead (UK → CA)
                  </span>
                  <Badge variant="lime" className="text-[11px]">
                    Saved · v2
                  </Badge>
                </div>

                <div className="grid gap-3 rounded-b-2xl border-x border-b border-ur-border bg-ur-canvas p-4 sm:grid-cols-12">
                  <div className="rounded-xl border border-ur-border bg-white p-4 text-[#17251F] shadow-xs sm:col-span-7">
                    <div className="border-b-2 border-[#174C3C] pb-2">
                      <p className="font-display text-sm font-bold">Grace Okafor</p>
                      <p className="text-[11px] font-medium text-[#174C3C]">
                        Customer Operations Analyst
                      </p>
                      <p className="text-[10px] text-[#5c6a63]">
                        Toronto, ON · Letter · en-CA
                      </p>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <p className="text-[9px] font-bold tracking-wider text-[#174C3C] uppercase">
                        Professional Summary
                      </p>
                      <div className="h-2 w-full rounded bg-[#e8ede9]" />
                      <div className="h-2 w-11/12 rounded bg-[#e8ede9]" />
                      <div className="h-2 w-4/5 rounded bg-[#e8ede9]" />
                    </div>
                    <div className="mt-3 space-y-1.5">
                      <div className="flex justify-between text-[9px] font-bold tracking-wider text-[#174C3C] uppercase">
                        <span>Experience</span>
                        <span className="font-normal text-[#5c6a63]">Jan 2022 – Present</span>
                      </div>
                      <p className="text-[11px] font-semibold">Operations Analyst — Northbridge</p>
                      <div className="h-1.5 w-full rounded bg-[#e8ede9]" />
                      <div className="h-1.5 w-10/12 rounded bg-[#e8ede9]" />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {["SQL", "SLA Management", "Stakeholders"].map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#e8f1eb] px-1.5 py-0.5 text-[9px] font-medium text-[#174C3C]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 sm:col-span-5">
                    <div className="rounded-xl border border-ur-border bg-ur-surface p-3">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-ur-slate">Career Profile</span>
                        <span className="font-display font-bold text-ur-emerald-text">88%</span>
                      </div>
                      <ProgressBar value={88} className="mt-2 h-2" />
                    </div>

                    <div className="rounded-xl border border-ur-border bg-ur-surface p-3">
                      <p className="text-[10px] font-semibold tracking-wider text-ur-slate uppercase">
                        Evidence Match
                      </p>
                      <div className="mt-2 space-y-1.5">
                        <Badge variant="emerald" className="w-full justify-start">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Demonstrated · SQL
                        </Badge>
                        <Badge variant="forest" className="w-full justify-start">
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                          Transferable · Lead
                        </Badge>
                        <Badge variant="amber" className="w-full justify-start">
                          <Target className="h-3 w-3" aria-hidden="true" />
                          Needs evidence · CRM
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Regions Strip */}
        <section className="border-y border-ur-border bg-ur-surface py-6">
          <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-5 sm:flex-row sm:justify-between sm:px-6">
            <p className="shrink-0 text-xs font-semibold tracking-wider text-ur-slate uppercase">
              Configurable conventions for
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
              {REGIONS.map((region) => (
                <span
                  key={region}
                  className="rounded-lg border border-ur-border bg-ur-canvas px-2.5 py-1 text-xs font-medium text-ur-ink"
                >
                  {region}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Product Preview Showcase */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6">
          <ScrollReveal className="mx-auto mb-10 max-w-2xl space-y-2 text-center">
            <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
              Explore the workspace
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-ur-ink sm:text-4xl">
              Six connected tools, one calm workspace.
            </h2>
            <p className="text-sm text-ur-slate sm:text-base">
              Career Profile → Job Match → Resume Studio → TrustCheck → Interview Coach →
              Opportunity Hub.
            </p>
          </ScrollReveal>
          <ScrollReveal delay={0.08}>
            <ProductShowcase />
          </ScrollReveal>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-y border-ur-border bg-ur-surface py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <ScrollReveal className="mb-12 max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
                Features
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-ur-ink sm:text-4xl">
                Built for credibility, clarity, and momentum.
              </h2>
            </ScrollReveal>

            <StaggerGroup className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <StaggerItem key={feat.title}>
                    <AnimatedCard>
                      <Card className="group h-full bg-ur-canvas/60 transition-colors hover:border-ur-emerald/45 hover:bg-ur-surface">
                        <CardHeader className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-ur-border bg-ur-surface text-ur-forest transition-all duration-200 group-hover:scale-105 group-hover:bg-ur-forest group-hover:text-white dark:group-hover:text-[#08130e]">
                              <Icon className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <Badge variant="neutral" className="text-[11px]">
                              {feat.tag}
                            </Badge>
                          </div>
                          <CardTitle className="text-base">{feat.title}</CardTitle>
                          <CardDescription>{feat.body}</CardDescription>
                        </CardHeader>
                      </Card>
                    </AnimatedCard>
                  </StaggerItem>
                );
              })}
            </StaggerGroup>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-20 sm:px-6">
          <ScrollReveal className="mb-12 max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
              How It Works
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-ur-ink sm:text-4xl">
              From raw experience to interview-ready in four clear steps.
            </h2>
          </ScrollReveal>

          <StaggerGroup className="relative grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.step}>
                  <AnimatedCard>
                    <Card className="h-full">
                      <CardHeader className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-ur-forest">
                            <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                          </span>
                          <span className="font-display text-2xl font-bold text-ur-border">
                            {item.step}
                          </span>
                        </div>
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription className="text-xs">{item.body}</CardDescription>
                      </CardHeader>
                    </Card>
                  </AnimatedCard>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </section>

        {/* Testimonials */}
        <section className="border-y border-ur-border bg-ur-surface py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <ScrollReveal className="mb-10 max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
                Who It’s Built For
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-ur-ink">
                Designed around real applicant journeys.
              </h2>
            </ScrollReveal>
            <StaggerGroup className="grid gap-5 md:grid-cols-3">
              {TESTIMONIALS.map((t) => (
                <StaggerItem key={t.name}>
                  <Card className="h-full bg-ur-canvas/60">
                    <CardContent className="flex h-full flex-col justify-between gap-5 p-6">
                      <div className="space-y-3">
                        <Quote className="h-5 w-5 text-ur-emerald" aria-hidden="true" />
                        <p className="text-sm leading-relaxed text-ur-ink">{t.quote}</p>
                      </div>
                      <div className="border-t border-ur-border pt-3">
                        <p className="font-display text-sm font-semibold text-ur-ink">{t.name}</p>
                        <p className="text-xs text-ur-slate">{t.role}</p>
                        <p className="mt-1 text-[10px] text-ur-slate/80">{t.label}</p>
                      </div>
                    </CardContent>
                  </Card>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-6xl px-5 py-20 sm:px-6">
          <ScrollReveal className="mb-12 max-w-2xl space-y-2">
            <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
              Pricing
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-ur-ink sm:text-4xl">
              Simple, transparent plans
            </h2>
            <p className="text-sm text-ur-slate">
              Proposed launch pricing — start free today with no credit card required.
            </p>
          </ScrollReveal>

          <StaggerGroup className="grid gap-5 md:grid-cols-3">
            {[
              {
                name: "Free",
                price: "£0",
                period: "forever",
                desc: "For building your first tailored application.",
                perks: [
                  "One reusable Career Profile",
                  "One tailored CV / Resume",
                  "Live deterministic ATS checks",
                  "Starter interview questions",
                ],
                cta: "Get started free",
                highlight: false,
              },
              {
                name: "Pro",
                price: "£9.99",
                period: "/month",
                desc: "For active job seekers applying across multiple roles.",
                perks: [
                  "Multiple independent applications",
                  "Saved & locked CV version history",
                  "Full streaming UR Coach & TrustCheck",
                  "Selectable PDF & semantic DOCX export",
                ],
                cta: "Start with Pro",
                highlight: true,
              },
              {
                name: "Premium",
                price: "£19.99",
                period: "/month",
                desc: "For high-volume or international career moves.",
                perks: [
                  "Everything in Pro",
                  "Extended mock interview practice",
                  "Priority AI limits & reports",
                  "All 5 specialist templates",
                ],
                cta: "Start free",
                highlight: false,
              },
            ].map((plan) => (
              <StaggerItem key={plan.name}>
                <AnimatedCard>
                  <Card
                    className={
                      plan.highlight
                        ? "relative h-full border-ur-forest shadow-[0_18px_42px_rgba(23,76,60,0.14)] ring-1 ring-ur-forest"
                        : "h-full"
                    }
                  >
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle>{plan.name}</CardTitle>
                        {plan.highlight && <Badge variant="forest">Most popular</Badge>}
                      </div>
                      <p className="pt-2 font-display text-4xl font-bold tracking-tight text-ur-ink">
                        {plan.price}
                        <span className="ml-1 text-sm font-normal text-ur-slate">
                          {plan.period}
                        </span>
                      </p>
                      <CardDescription>{plan.desc}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      <ul className="space-y-2.5 text-sm text-ur-ink">
                        {plan.perks.map((perk) => (
                          <li key={perk} className="flex items-start gap-2">
                            <Check
                              className="mt-0.5 h-4 w-4 shrink-0 text-ur-emerald"
                              aria-hidden="true"
                            />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                      <Button
                        variant={plan.highlight ? "default" : "outline"}
                        size="lg"
                        className="w-full"
                        asChild
                      >
                        <Link href="/signup">{plan.cta}</Link>
                      </Button>
                    </CardContent>
                  </Card>
                </AnimatedCard>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </section>

        {/* Privacy & Security */}
        <section id="privacy" className="border-y border-ur-border bg-ur-surface py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <ScrollReveal className="mb-10 max-w-2xl space-y-2">
              <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
                Privacy &amp; Security
              </p>
              <h2 className="font-display text-3xl font-bold tracking-tight text-ur-ink">
                Your career history stays yours.
              </h2>
            </ScrollReveal>
            <div className="grid gap-5 md:grid-cols-3">
              {[
                {
                  icon: Database,
                  title: "Row-Level Security",
                  body: "Every table enforces strict per-user isolation so no other account can read, edit, or download your records.",
                },
                {
                  icon: KeyRound,
                  title: "Server-side AI keys",
                  body: "AI inference runs strictly on the server with schema validation, provenance checks, and non-PII usage logging.",
                },
                {
                  icon: Lock,
                  title: "Full export & erasure",
                  body: "Download a complete JSON copy of your workspace or permanently erase your account and private files in one step.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} className="bg-ur-canvas/60">
                    <CardHeader className="space-y-2">
                      <Icon className="h-5 w-5 text-ur-emerald-text" aria-hidden="true" />
                      <CardTitle className="text-base">{item.title}</CardTitle>
                      <CardDescription>{item.body}</CardDescription>
                    </CardHeader>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:px-6">
          <ScrollReveal className="mx-auto mb-10 max-w-2xl space-y-2 text-center">
            <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
              FAQ
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-ur-ink">
              Clear answers before you start.
            </h2>
          </ScrollReveal>
          <FaqSection />
        </section>

        {/* Closing CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-6">
          <ScrollReveal>
            <div className="ur-hero-forest-panel relative overflow-hidden rounded-3xl px-6 py-14 text-center text-white shadow-[0_24px_60px_rgba(23,76,60,0.22)] sm:px-12">
              <svg
                aria-hidden="true"
                viewBox="0 0 600 220"
                fill="none"
                className="pointer-events-none absolute -right-10 -bottom-10 h-64 w-96 opacity-20"
              >
                <path
                  d="M20 200C150 180 220 110 340 80C440 55 500 30 570 15"
                  stroke="#C7E7A5"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
              <div className="relative z-10 mx-auto max-w-2xl space-y-5">
                <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
                  Build Your Next Move. Make Your Potential Visible.
                </h2>
                <p className="text-sm text-white/80 sm:text-base">
                  Create your free workspace using Google, LinkedIn, GitHub, or email.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <Button
                    size="lg"
                    className="bg-ur-lime text-[#17251F] hover:bg-[#b8df90] dark:text-[#17251F]"
                    asChild
                  >
                    <Link href="/signup">
                      Build My CV
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                    asChild
                  >
                    <Link href="/login">Sign In</Link>
                  </Button>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
