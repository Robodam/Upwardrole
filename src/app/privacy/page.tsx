import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-3xl space-y-6 px-5 py-16 text-sm leading-relaxed text-ur-slate sm:px-6">
        <h1 className="font-display text-3xl font-bold text-ur-ink">Privacy Policy</h1>
        <p>
          UpwardRole protects personal career records, uploaded CVs, applications, and interview
          sessions using PostgreSQL Row Level Security and private encrypted storage buckets.
        </p>
        <h2 className="font-display text-lg font-semibold text-ur-ink">Payment Security</h2>
        <p>
          We never store raw card numbers, CVVs, or payment passwords. All payment details are
          processed and tokenised directly by Stripe or PayPal.
        </p>
        <h2 className="font-display text-lg font-semibold text-ur-ink">AI Processing</h2>
        <p>
          When you request extraction, matching, rewriting, or coaching, only the relevant text
          is sent server-side to the configured AI inference provider. You review and approve all
          suggestions before they enter confirmed documents.
        </p>
        <h2 className="font-display text-lg font-semibold text-ur-ink">Your Rights</h2>
        <p>
          Authenticated users can download a JSON copy of their workspace data or permanently erase
          their account and private files from <strong>Settings → Account &amp; Privacy</strong>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
