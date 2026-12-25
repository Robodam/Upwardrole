import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";

const LEGAL_SECTIONS = [
  { title: "User Agreement", summary: "Governs account registration, accurate information, and platform access terms." },
  { title: "Privacy Policy", summary: "Explains data collected, lawful bases under GDPR, retention periods, and your rights." },
  { title: "Professional Community Policies", summary: "Standards for respectful networking, messaging, comments, and job shares." },
  { title: "Cookie Policy", summary: "Separates essential security cookies from optional analytics and advertising cookies." },
  { title: "Copyright & Intellectual Property Policy", summary: "Users retain ownership of their CVs and uploaded materials." },
  { title: "Brand Policy", summary: "Guidelines governing the UpwardRole name, logo, and upward-U favicon." },
  { title: "Guest Controls", summary: "What public visitors can browse and how to withdraw optional cookie consent." },
  { title: "Community Guidelines", summary: "Zero tolerance for harassment, fraud, impersonation, discrimination, or spam." },
  { title: "Regional Information", summary: "Explains UK/US/CA/AU/IE/NG/DE/FR/NL CV conventions and visa disclaimers." },
  { title: "User Obligations", summary: "Keep login credentials secure and never submit fabricated or unauthorised data." },
  { title: "Advertising Policy", summary: "Clear Sponsored labels, campaign budget honesty, and moderation standards." },
  { title: "AI Usage Policy", summary: "Server-side AI processing, human approval before saving, and anti-hallucination rules." },
  { title: "Subscription & Refund Policy", summary: "Transparent monthly/annual pricing, 30-day non-auto-charging trials, and data-safe downgrades." },
  { title: "Data Protection Information", summary: "Encryption in transit, least-privilege RLS, SHA-256 token hashing, and DSR workflows." },
];

export default function LegalCentrePage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-4xl space-y-6 px-5 py-12 sm:px-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            Legal Information Centre
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Policies, rights &amp; platform obligations
          </h1>
          <p className="text-xs text-ur-slate">Last updated: December 2026 · Expand any policy for summary details.</p>
        </div>

        <div className="space-y-2.5">
          {LEGAL_SECTIONS.map((sec) => (
            <details
              key={sec.title}
              className="group rounded-2xl border border-ur-border bg-ur-surface p-4"
            >
              <summary className="cursor-pointer font-display text-sm font-semibold text-ur-ink">
                {sec.title}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-ur-slate">{sec.summary}</p>
            </details>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
