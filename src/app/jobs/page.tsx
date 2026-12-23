import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { JobMarketplace } from "@/components/jobs/job-marketplace";

export default function JobsPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <div className="mb-8 space-y-2">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            Job Marketplace
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Discover roles aligned with your real experience
          </h1>
          <p className="max-w-2xl text-sm text-ur-slate sm:text-base">
            Filter by region, remote policy, and transparent UK Skilled Worker sponsorship status.
            Sign in to score any vacancy against your saved Career Profile and apply directly.
          </p>
        </div>
        <JobMarketplace />
      </main>
      <SiteFooter />
    </div>
  );
}
