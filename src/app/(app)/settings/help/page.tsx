"use client";

import * as React from "react";
import Link from "next/link";
import { Search, ThumbsDown, ThumbsUp } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface GuideTopic {
  slug: string;
  title: string;
  category: string;
  href: string;
  plan: string;
  summary: string;
  steps: string[];
  privacyNote: string;
}

const GUIDES: GuideTopic[] = [
  {
    slug: "career-profile",
    title: "Career Profile & Reset / Delete",
    category: "Core Career",
    href: "/career-profile",
    plan: "All plans",
    summary: "Store confirmed experience, education, skills, certifications, projects, and uploaded avatar once.",
    steps: [
      "Upload a JPG/PNG/WEBP profile picture — it updates immediately in the left sidebar and top-right menu.",
      "Add experience manually or import a PDF/DOCX CV or GitHub/LinkedIn project notes (all items require your review).",
      "To start over cleanly, scroll to Delete career profile and start again and type DELETE MY PROFILE.",
    ],
    privacyNote: "Resetting your profile never deletes your login, billing history, messages, or applications.",
  },
  {
    slug: "resume-studio",
    title: "Resume Studio & Exports",
    category: "Core Career",
    href: "/resume-studio",
    plan: "Free (limited) / Pro / Premium",
    summary: "Edit ATS-conscious CV templates powered by one canonical AST, run TrustCheck, and export PDF or DOCX.",
    steps: [
      "Select a target country/region to apply matching paper size, date format, and spelling rules.",
      "Use UR Coach to tailor sections without inventing dates, metrics, or credentials.",
      "Preview before exporting clean PDF or DOCX files.",
    ],
    privacyNote: "Exports are generated for your account only and respect your visibility settings.",
  },
  {
    slug: "messages-calls",
    title: "Messages, Emojis, Stickers, GIFs & Calls",
    category: "Communication",
    href: "/messages",
    plan: "All plans (group limits vary by tier)",
    summary: "1:1 & group messaging with safe copy/paste, emojis, stickers, GIF/meme search, expand view, unread counters, and voice/video calls.",
    steps: [
      "Click the emoji button inside any chat box to pick emojis, curated stickers, or search GIFs/memes.",
      "Click the expand icon at the top-right corner of any chat box to maximise/restore while preserving drafts.",
      "Use Audio call or Video call in the chat header to call directly. Recording stays OFF unless every participant consents.",
      "Edit your own messages within 15 minutes or use Mark as unread to flag conversations for follow-up.",
    ],
    privacyNote: "Private messages are never exposed to ordinary admins. GIF search requires server API keys.",
  },
  {
    slug: "community",
    title: "Community Feed & Content Controls",
    category: "Communication",
    href: "/community",
    plan: "All plans",
    summary: "Share updates, photos, videos, emojis, and GIFs while controlling who can like, comment, or reshare your content.",
    steps: [
      "Use Photo/Video upload or the emoji/GIF picker in the post composer before clicking Publish.",
      "Visit Settings → Content & Privacy Controls to restrict likes, comments, reshares, messages, or calls to everyone, connections, or nobody.",
    ],
    privacyNote: "Interaction controls are enforced server-side across APIs and feeds.",
  },
  {
    slug: "jobs-alerts",
    title: "Job Marketplace & Alerts",
    category: "Jobs",
    href: "/jobs",
    plan: "All plans (alert frequency varies)",
    summary: "Browse vacancies with decimal hourly or annual pay rates, transparent UK sponsor indicators, and owner-only edit/delete.",
    steps: [
      "Filter by region, remote policy, and sponsorship status.",
      "Only the member who posted a vacancy can edit or delete it.",
      "Configure job alerts in Settings → Job Alerts for instant, daily, or weekly email digests.",
    ],
    privacyNote: "Employer-declared sponsor status is labelled honestly until independently verified.",
  },
  {
    slug: "security-mfa",
    title: "Security, MFA & 10-Minute Session Timeout",
    category: "Account & Security",
    href: "/settings/security",
    plan: "All plans",
    summary: "Protect your account with Authenticator App (TOTP) or Email OTP MFA, recovery codes, and HttpOnly 10-minute inactivity sessions.",
    steps: [
      "Enable TOTP or Email OTP in Settings → Security & MFA and store your backup recovery codes safely.",
      "Fresh sign-ins always require MFA verification when enabled before dashboard access is granted.",
      "At 9 minutes of inactivity, confirm Continue Working to extend your session or log out cleanly.",
    ],
    privacyNote: "Session tokens and MFA secrets are never exposed in frontend logs or plaintext storage.",
  },
  {
    slug: "regional-language",
    title: "Regional Preferences & Language Switcher",
    category: "Account & Security",
    href: "/settings/regional",
    plan: "All plans",
    summary: "Configure country, language, currency, timezone, date format, 12h/24h time format, and job-search locations.",
    steps: [
      "Change your authenticated app language inside the top-right Profile Image Dropdown or Regional Preferences.",
      "On the public website, change language using the selector in the bottom-right footer.",
    ],
    privacyNote: "Your chosen region stays independent of your browser locale or IP location.",
  },
  {
    slug: "admin-governance",
    title: "Admin Centre, Veto Power & Feedback Intelligence",
    category: "Administration",
    href: "/admin",
    plan: "Authorised admins only",
    summary: "Server-enforced 6-role RBAC, user suspend/block/ban, content moderation, Super Admin Veto Queue, append-only audit logs, and Feedback exports.",
    steps: [
      "Authorised admins switch between Admin Mode and User Mode inside /admin.",
      "Critical changes proposed by non-Super-Admins enter the Veto Queue until approved or vetoed by a Super Admin.",
      "Review 1–5 star ratings and export formula-safe CSV reports inside /admin/feedback.",
    ],
    privacyNote: "Every privileged action and export is recorded in the append-only audit log.",
  },
];

export default function HelpCentrePage() {
  const [query, setQuery] = React.useState("");
  const [votes, setVotes] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const topic = params.get("topic");
    if (topic) setQuery(topic.replace(/[-_]/g, " "));
  }, []);

  async function vote(slug: string, helpful: boolean) {
    setVotes((prev) => ({ ...prev, [slug]: helpful }));
    await fetch("/api/v1/help/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleSlug: slug, helpful }),
    }).catch(() => null);
  }

  const q = query.trim().toLowerCase();
  const visible = q
    ? GUIDES.filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.category.toLowerCase().includes(q) ||
          g.summary.toLowerCase().includes(q) ||
          g.slug.toLowerCase().includes(q)
      )
    : GUIDES;

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Help Centre"
        title="Guides, walkthroughs & troubleshooting"
        description="Search real shipped UpwardRole features. Guide helpfulness votes are tracked separately from 1–5 star feature ratings."
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ur-slate" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search help articles (e.g. MFA, GIFs, Profile reset)..."
          aria-label="Search help guides"
          className="h-10 w-full rounded-xl border border-ur-border bg-ur-surface pr-3 pl-9 text-sm text-ur-ink"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((g) => (
          <Card key={g.slug}>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="forest">{g.category}</Badge>
                <span className="text-[11px] text-ur-slate">{g.plan}</span>
              </div>
              <CardTitle className="pt-1 text-base">{g.title}</CardTitle>
              <CardDescription>{g.summary}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <ol className="list-decimal space-y-1 pl-4 text-ur-ink">
                {g.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
              <p className="rounded-lg bg-ur-canvas p-2.5 text-[11px] text-ur-slate">
                <strong>Privacy &amp; safety:</strong> {g.privacyNote}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ur-border pt-2.5">
                <Link href={g.href} className="font-semibold text-ur-emerald-text hover:underline">
                  Open feature →
                </Link>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-ur-slate">Helpful?</span>
                  <Button
                    size="sm"
                    variant={votes[g.slug] === true ? "default" : "ghost"}
                    className="h-7 px-2"
                    aria-label="Mark guide helpful"
                    onClick={() => void vote(g.slug, true)}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant={votes[g.slug] === false ? "destructive" : "ghost"}
                    className="h-7 px-2"
                    aria-label="Mark guide not helpful"
                    onClick={() => void vote(g.slug, false)}
                  >
                    <ThumbsDown className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
