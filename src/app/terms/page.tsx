import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-3xl space-y-6 px-5 py-16 text-sm leading-relaxed text-ur-slate sm:px-6">
        <h1 className="font-display text-3xl font-bold text-ur-ink">Terms &amp; Conditions</h1>
        <p>
          By using UpwardRole, you agree to submit accurate information in your Career Profile and
          review all AI-generated suggestions before using them in job applications.
        </p>
        <h2 className="font-display text-lg font-semibold text-ur-ink">Estimates &amp; Outcomes</h2>
        <p>
          ATS compatibility scores, job match percentages, and interview coaching feedback are
          informative estimates designed to improve clarity. UpwardRole does not guarantee ATS
          passes, interviews, job offers, or visa sponsorship eligibility.
        </p>
        <h2 className="font-display text-lg font-semibold text-ur-ink">Subscriptions &amp; Renewals</h2>
        <p>
          Paid plans renew according to the interval selected at checkout (monthly or annual) and
          can be canceled anytime from <strong>Settings → Billing &amp; Payments</strong>. All
          access changes occur only after server-side payment verification.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
