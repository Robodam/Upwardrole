import * as React from "react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { BillingDashboard } from "@/components/billing/billing-dashboard";

export default function BillingSettingsPage() {
  return (
    <div>
      <WorkspaceHeader
        badge="Billing & Payments"
        title="Plans, credits & payment history"
        description="Manage subscriptions, pay-per-use AI credits, Stripe/PayPal checkouts, and invoices."
      />
      <React.Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-ur-surface" />}
      >
        <BillingDashboard />
      </React.Suspense>
    </div>
  );
}
