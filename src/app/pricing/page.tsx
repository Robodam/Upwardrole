import * as React from "react";
import { MainNavigation } from "@/components/marketing/main-navigation";
import { SiteFooter } from "@/components/marketing/site-footer";
import { BillingDashboard } from "@/components/billing/billing-dashboard";

export default function PricingPage() {
  return (
    <div className="min-h-screen bg-ur-canvas text-ur-ink">
      <MainNavigation />
      <main id="main-content" className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
        <div className="mb-10 max-w-2xl space-y-2">
          <p className="text-xs font-semibold tracking-wider text-ur-emerald-text uppercase">
            Pricing &amp; Monetisation
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Flexible plans, AI credit packs &amp; employer listings
          </h1>
          <p className="text-sm text-ur-slate sm:text-base">
            Pay securely with Stripe (debit/credit cards &amp; regional wallets) or PayPal. All
            subscriptions and one-time packs are verified server-side.
          </p>
        </div>
        <React.Suspense
          fallback={<div className="h-64 animate-pulse rounded-2xl bg-ur-surface" />}
        >
          <BillingDashboard />
        </React.Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
