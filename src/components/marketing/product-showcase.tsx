"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Briefcase,
  CheckCircle2,
  FileSearch,
  FileText,
  Sparkles,
  Target,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProgressBar, UR_EASE } from "@/components/motion/motion-primitives";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "profile", label: "Career Profile", icon: UserRound },
  { id: "studio", label: "Resume Studio", icon: FileText },
  { id: "match", label: "Job Matching", icon: Target },
  { id: "ats", label: "ATS Checker", icon: FileSearch },
  { id: "coach", label: "AI Assistant", icon: Sparkles },
  { id: "hub", label: "Opportunity Hub", icon: Briefcase },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function ProductShowcase() {
  const [active, setActive] = React.useState<TabId>("studio");

  return (
    <div className="space-y-6">
      {/* Animated pill tab bar */}
      <div
        role="tablist"
        aria-label="Product interface previews"
        className="flex flex-wrap justify-center gap-2"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(tab.id)}
              className={cn(
                "relative inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors sm:text-sm",
                isActive
                  ? "border-transparent text-white dark:text-[#08130e]"
                  : "border-ur-border bg-ur-surface text-ur-slate hover:border-ur-emerald/40 hover:text-ur-ink"
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="showcase-active-tab"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-ur-forest shadow-sm"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Preview frame */}
      <div className="overflow-hidden rounded-3xl border border-ur-border bg-ur-surface p-3 shadow-[var(--ur-shadow-elevated)]">
        <div className="flex items-center justify-between rounded-t-2xl border border-ur-border bg-ur-surface-muted px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-ur-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-ur-border" />
              <span className="h-2.5 w-2.5 rounded-full bg-ur-border" />
            </span>
            <span className="ml-2 text-xs font-medium text-ur-ink">
              UpwardRole Workspace · Sample Preview
            </span>
          </div>
          <Badge variant="lime" className="text-[11px]">
            Interactive Preview
          </Badge>
        </div>

        <div className="min-h-[300px] rounded-b-2xl border-x border-b border-ur-border bg-ur-canvas p-5 sm:p-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.24, ease: UR_EASE }}
            >
              {active === "profile" && (
                <div className="grid gap-4 md:grid-cols-12">
                  <div className="space-y-3 rounded-2xl border border-ur-border bg-ur-surface p-5 md:col-span-5">
                    <div className="flex items-center justify-between">
                      <p className="font-display text-sm font-bold text-ur-ink">
                        Career Profile Health
                      </p>
                      <span className="font-display text-lg font-bold text-ur-emerald-text">
                        86%
                      </span>
                    </div>
                    <ProgressBar value={86} />
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      <Badge variant="emerald">Confirmed facts</Badge>
                      <Badge variant="amber">AI suggestions staged</Badge>
                    </div>
                    <p className="text-xs text-ur-slate">
                      Upload a PDF or DOCX once — every extracted item waits for your explicit
                      approval before entering a CV.
                    </p>
                  </div>
                  <div className="space-y-2.5 md:col-span-7">
                    {[
                      { title: "Operations Analyst · Northbridge Systems", status: "Confirmed", variant: "emerald" as const },
                      { title: "SQL Reporting & Process Mapping", status: "Confirmed", variant: "emerald" as const },
                      { title: "Led weekly KPI review for 9 staff", status: "Review suggestion", variant: "amber" as const },
                    ].map((row) => (
                      <div
                        key={row.title}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ur-border bg-ur-surface p-4"
                      >
                        <span className="text-sm font-medium text-ur-ink">{row.title}</span>
                        <Badge variant={row.variant}>{row.status}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {active === "studio" && (
                <div className="grid gap-4 md:grid-cols-12">
                  <div className="space-y-2.5 rounded-2xl border border-ur-border bg-ur-surface p-4 md:col-span-4">
                    <p className="text-xs font-semibold tracking-wider text-ur-slate uppercase">
                      Sections
                    </p>
                    {["Personal Profile", "Experience", "Skills & Tools", "Education"].map((s, i) => (
                      <div
                        key={s}
                        className={cn(
                          "flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium",
                          i === 0
                            ? "border-ur-emerald/40 bg-[var(--ur-emerald-bg)] text-ur-emerald-text"
                            : "border-ur-border bg-ur-canvas text-ur-ink"
                        )}
                      >
                        <span>{s}</span>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </div>
                    ))}
                    <div className="pt-2">
                      <p className="text-[11px] text-ur-slate">
                        5 active templates · PDF &amp; DOCX export · Revision history
                      </p>
                    </div>
                  </div>
                  <div className="rounded-2xl border border-ur-border bg-white p-5 text-[#17251F] shadow-sm md:col-span-8">
                    <div className="border-b-2 border-[#174C3C] pb-2.5">
                      <p className="font-display text-base font-bold">Grace Okafor</p>
                      <p className="text-xs font-medium text-[#174C3C]">
                        Operations Analyst · Toronto, ON (Letter · en-CA)
                      </p>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-[#3a4a43]">
                      Detail-focused operations analyst transitioning from UK financial services
                      to Canadian SaaS. Experienced in SQL reporting, SLA tracking, and process
                      documentation grounded in measurable team outcomes.
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-[#f4f7f5] p-2.5 text-[11px]">
                        <p className="font-semibold text-[#17251F]">Northbridge Systems</p>
                        <p className="text-[#4a5650]">Jan 2022 – Present</p>
                      </div>
                      <div className="rounded-lg bg-[#f4f7f5] p-2.5 text-[11px]">
                        <p className="font-semibold text-[#17251F]">Harbourline Financial</p>
                        <p className="text-[#4a5650]">Aug 2019 – Dec 2021</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {active === "match" && (
                <div className="grid gap-3 md:grid-cols-2">
                  {[
                    { req: "SQL & KPI dashboard reporting", type: "Demonstrated", variant: "emerald" as const, note: "Backed by Operations Analyst role & Skills" },
                    { req: "Cross-functional stakeholder comms", type: "Transferable", variant: "forest" as const, note: "Linked to escalation playbook redesign" },
                    { req: "Salesforce CRM administration", type: "Needs evidence", variant: "amber" as const, note: "Follow-up: Have you configured workflows?" },
                    { req: "Enterprise Kubernetes deployment", type: "Not found", variant: "neutral" as const, note: "Honest gap — never invented on your CV" },
                  ].map((item) => (
                    <div
                      key={item.req}
                      className="rounded-2xl border border-ur-border bg-ur-surface p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium text-ur-ink">{item.req}</p>
                        <Badge variant={item.variant}>{item.type}</Badge>
                      </div>
                      <p className="mt-2 text-xs text-ur-slate">{item.note}</p>
                    </div>
                  ))}
                </div>
              )}

              {active === "ats" && (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { label: "Formatting Compatibility", score: 96 },
                      { label: "Keyword Coverage", score: 84 },
                      { label: "Requirement Fit", score: 78 },
                    ].map((m) => (
                      <div
                        key={m.label}
                        className="rounded-2xl border border-ur-border bg-ur-surface p-4"
                      >
                        <p className="text-xs text-ur-slate">{m.label}</p>
                        <p className="mt-1 font-display text-2xl font-bold text-ur-ink">
                          {m.score}%
                        </p>
                        <ProgressBar value={m.score} className="mt-2.5" />
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-ur-border bg-ur-surface p-4 text-xs text-ur-slate">
                    <strong className="text-ur-ink">Transparent methodology:</strong> Missing
                    keywords are split honestly into <em>supported in your profile</em> vs{" "}
                    <em>unsupported gap</em>. Estimates help guide clarity — never a guaranteed
                    ATS pass.
                  </div>
                </div>
              )}

              {active === "coach" && (
                <div className="mx-auto max-w-2xl space-y-3 rounded-2xl border border-ur-border bg-ur-surface p-5">
                  <div className="ml-auto max-w-[80%] rounded-xl bg-ur-forest px-4 py-2.5 text-xs text-white dark:text-[#08130e] dark:font-medium">
                    How can I make my hospitality leadership experience credible for an IT Service
                    Desk role?
                  </div>
                  <div className="mr-auto max-w-[88%] space-y-2 rounded-xl border border-ur-border bg-ur-canvas px-4 py-3 text-xs leading-relaxed text-ur-ink">
                    <div className="flex items-center gap-1.5 font-semibold text-ur-emerald-text">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      UR Coach · Resume Studio context
                    </div>
                    <p>
                      Highlight triage under pressure, shift handovers, escalation resolution, and
                      training new starters — framed clearly as transferable strengths rather than
                      claiming direct IT tooling experience you don’t have yet.
                    </p>
                  </div>
                </div>
              )}

              {active === "hub" && (
                <div className="space-y-2.5">
                  {[
                    { role: "Service Desk Analyst", company: "Northbridge Systems", region: "GB", status: "Interview prep", v: "emerald" as const },
                    { role: "Operations Analyst", company: "Mapleleaf Cloud", region: "CA", status: "Resume in progress", v: "forest" as const },
                    { role: "Customer Success Lead", company: "Harbourline SaaS", region: "US", status: "Applied", v: "neutral" as const },
                  ].map((app) => (
                    <div
                      key={app.role}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ur-border bg-ur-surface p-4"
                    >
                      <div>
                        <p className="text-sm font-semibold text-ur-ink">{app.role}</p>
                        <p className="text-xs text-ur-slate">
                          {app.company} · Independent CV &amp; regional rules
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="neutral">{app.region}</Badge>
                        <Badge variant={app.v}>{app.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
