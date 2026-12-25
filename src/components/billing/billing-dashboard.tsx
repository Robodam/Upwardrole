"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressBar } from "@/components/motion/motion-primitives";
import {
  ADDON_CATALOG,
  BILLING_PLANS,
  CURRENCIES,
  formatMoneyMinor,
  getPlanPriceMinor,
  type BillingInterval,
  type SupportedCurrency,
} from "@/lib/billing/catalog";

interface UsageMeter {
  key: string;
  label: string;
  enabled: boolean;
  limit: number | null;
  resetPeriod: string;
  used: number;
  remaining: number | null;
}

interface EntitlementSnapshot {
  tier: string;
  effectiveTier: string;
  status: string;
  meters: UsageMeter[];
}

const COMPARISON_ROWS: Array<{
  label: string;
  free: string;
  pro: string;
  premium: string;
}> = [
  { label: "Reusable Career Profile", free: "Included", pro: "Included", premium: "Included" },
  { label: "Active job applications", free: "1", pro: "100", premium: "Unlimited" },
  { label: "CV versions per application", free: "1", pro: "Unlimited", premium: "Unlimited" },
  { label: "AI CV generations / month", free: "2", pro: "25", premium: "75" },
  { label: "UR Coach messages / day", free: "15", pro: "150", premium: "500" },
  { label: "AI section rewrites / day", free: "10", pro: "100", premium: "300" },
  { label: "Semantic ATS deep checks / day", free: "5", pro: "50", premium: "150" },
  { label: "TrustCheck audits / day", free: "3", pro: "30", premium: "100" },
  { label: "Mock interview sessions / month", free: "1 (max 5 Qs)", pro: "15 (max 12 Qs)", premium: "50 (max 15 Qs)" },
  { label: "Saved marketplace jobs", free: "5", pro: "100", premium: "Unlimited" },
  { label: "Job alert profiles", free: "1 (Daily/Weekly)", pro: "10 (Daily/Weekly)", premium: "Unlimited (+ Instant)" },
  { label: "ATS-conscious PDF export", free: "Included", pro: "Included", premium: "Included" },
  { label: "Semantic DOCX export", free: "—", pro: "Included", premium: "Included" },
  { label: "All 5 ATS-conscious templates", free: "Core set", pro: "All 5", premium: "All 5" },
];

interface BillingOverview {
  subscription: {
    plan_tier: string;
    status: string;
    billing_interval?: string;
    provider?: string | null;
    period_end?: string | null;
    cancel_at_period_end?: boolean;
    ai_credits_balance?: number;
  } | null;
  payments: Array<{
    id: string;
    provider: string;
    product_code: string;
    amount_minor: number;
    currency: string;
    status: string;
    receipt_url: string | null;
    created_at: string;
  }>;
  savedMethods: Array<{
    id: string;
    provider: string;
    brand: string | null;
    last4: string | null;
    exp_month: number | null;
    exp_year: number | null;
  }>;
  capabilities: {
    stripe: boolean;
    paypal: boolean;
    resend: boolean;
  };
}

export function BillingDashboard() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const paypalToken = searchParams.get("token");
  const paypalProvider = searchParams.get("provider");

  const [interval, setInterval] = React.useState<BillingInterval>("monthly");
  const [currency, setCurrency] = React.useState<SupportedCurrency>("GBP");
  const [saveMethod, setSaveMethod] = React.useState(true);
  const [overview, setOverview] = React.useState<BillingOverview | null>(null);
  const [entitlements, setEntitlements] = React.useState<EntitlementSnapshot | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busyCode, setBusyCode] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(
    statusParam === "success"
      ? "Payment submitted. Access updates automatically once verified by the payment provider webhook."
      : statusParam === "canceled"
        ? "Checkout was canceled. No charges were made."
        : null
  );
  const [error, setError] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, entRes] = await Promise.all([
        fetch("/api/v1/billing/overview"),
        fetch("/api/v1/billing/entitlements"),
      ]);
      if (ovRes.ok) {
        const json = await ovRes.json();
        setOverview(json.data);
      }
      if (entRes.ok) {
        const json = await entRes.json();
        setEntitlements(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  // Complete server-side PayPal capture if returning from PayPal approval
  React.useEffect(() => {
    if (paypalProvider === "paypal" && paypalToken) {
      fetch("/api/v1/billing/paypal/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: paypalToken }),
      })
        .then(async (res) => {
          const json = await res.json();
          if (res.ok) {
            setNotice("PayPal payment verified and fulfilled. Your workspace is updated.");
            loadOverview();
          } else {
            setError(json?.error?.message ?? "PayPal verification failed.");
          }
        })
        .catch(() => setError("Network error while verifying PayPal order."));
    }
  }, [paypalProvider, paypalToken, loadOverview]);

  async function checkoutStripe(productCode: string) {
    setError(null);
    setBusyCode(`stripe-${productCode}`);
    try {
      const res = await fetch("/api/v1/billing/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productCode, currency, savePaymentMethod: saveMethod }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Stripe checkout failed.");
      if (json.data?.url) {
        window.location.href = json.data.url;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start Stripe checkout.");
    } finally {
      setBusyCode(null);
    }
  }

  async function checkoutPayPal(productCode: string) {
    setError(null);
    setBusyCode(`paypal-${productCode}`);
    try {
      const res = await fetch("/api/v1/billing/paypal/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productCode, currency }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "PayPal checkout failed.");
      if (json.data?.url) {
        window.location.href = json.data.url;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start PayPal checkout.");
    } finally {
      setBusyCode(null);
    }
  }

  async function openStripePortal() {
    setError(null);
    const res = await fetch("/api/v1/billing/portal", { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Billing portal unavailable.");
      return;
    }
    if (json.data?.url) window.location.href = json.data.url;
  }

  async function cancelSubscription() {
    if (!window.confirm("Cancel renewal at the end of your current billing period?")) return;
    setError(null);
    const res = await fetch("/api/v1/billing/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ immediate: false }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not cancel subscription.");
      return;
    }
    setNotice("Your subscription will remain active until the end of the current period.");
    loadOverview();
  }

  async function changePlan(targetPlan: "free" | "pro" | "premium") {
    setError(null);
    if (
      targetPlan === "free" &&
      !window.confirm(
        "Schedule a downgrade to Free at the end of your current billing period? Your CVs, profiles, and applications will NOT be deleted."
      )
    ) {
      return;
    }
    setBusyCode(`change-${targetPlan}`);
    try {
      const res = await fetch("/api/v1/billing/change-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPlan, interval }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not change plan.");
      if (json.data?.requiresCheckout && json.data?.productCode) {
        await checkoutStripe(json.data.productCode);
        return;
      }
      setNotice(json.data?.message ?? "Plan updated.");
      loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Plan change failed.");
    } finally {
      setBusyCode(null);
    }
  }

  async function removeSavedMethod(methodId: string) {
    await fetch("/api/v1/billing/overview", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ methodId }),
    });
    loadOverview();
  }

  const sub = overview?.subscription;
  const activeTier = sub?.plan_tier ?? "free";

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-ur-emerald/30 bg-[var(--ur-emerald-bg)] p-3.5 text-sm text-ur-emerald-text">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-ur-rose/30 bg-ur-rose-bg p-3.5 text-sm text-[var(--ur-rose-text)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Current Subscription Summary */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <CardTitle>Current plan: {activeTier.toUpperCase()}</CardTitle>
              <Badge variant={sub?.status === "active" ? "emerald" : "neutral"}>
                {sub?.status ?? "active"}
              </Badge>
            </div>
            <CardDescription>
              {sub?.period_end
                ? `Current period ends ${new Date(sub.period_end).toLocaleDateString()}${sub.cancel_at_period_end ? " (canceling at period end)" : ""}`
                : "No renewal charges on the Free plan."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="lime">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {sub?.ai_credits_balance ?? 0} AI credits
            </Badge>
            {sub?.provider === "stripe" && (
              <Button size="sm" variant="outline" onClick={openStripePortal}>
                Manage in Stripe
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
            {activeTier !== "free" && !sub?.cancel_at_period_end && (
              <Button size="sm" variant="ghost" onClick={cancelSubscription}>
                Cancel plan
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Current Usage Allowances */}
      {entitlements && entitlements.meters.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Your live usage allowances</CardTitle>
            <CardDescription>
              Enforced automatically on the server for your{" "}
              <strong className="text-ur-ink uppercase">{entitlements.effectiveTier}</strong> plan.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {entitlements.meters.map((m) => {
              const pct =
                m.limit === null || m.limit === 0
                  ? 0
                  : Math.min(100, Math.round((m.used / m.limit) * 100));
              return (
                <div
                  key={m.key}
                  className="space-y-1.5 rounded-xl border border-ur-border bg-ur-canvas p-3"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-ur-ink">{m.label}</span>
                    <span className="font-semibold text-ur-slate">
                      {m.limit === null ? `${m.used} / ∞` : `${m.used} / ${m.limit}`}
                    </span>
                  </div>
                  {m.limit !== null && <ProgressBar value={pct} />}
                  <p className="text-[11px] text-ur-slate">
                    {m.resetPeriod === "daily"
                      ? "Resets daily (UTC)"
                      : m.resetPeriod === "monthly"
                        ? "Resets monthly"
                        : m.limit === null
                          ? "Unlimited on your plan"
                          : `${m.remaining ?? 0} remaining`}
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Gateway configuration indicator */}
      {!loading && overview && (!overview.capabilities.stripe || !overview.capabilities.paypal) && (
        <Card className="border-ur-amber/35 bg-ur-amber-bg">
          <CardContent className="flex items-start gap-2.5 p-4 text-xs text-[var(--ur-amber-text)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Payment gateway credentials status</p>
              <p className="mt-1">
                Stripe: <strong>{overview.capabilities.stripe ? "Connected" : "Awaiting STRIPE_SECRET_KEY"}</strong> ·{" "}
                PayPal: <strong>{overview.capabilities.paypal ? "Connected" : "Awaiting PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET"}</strong>.{" "}
                All payments are verified strictly server-side — no simulated charges are ever recorded.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-ur-border bg-ur-surface p-1">
          {(["monthly", "annual"] as const).map((intv) => (
            <button
              key={intv}
              type="button"
              onClick={() => setInterval(intv)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium capitalize transition-colors ${
                interval === intv
                  ? "bg-ur-forest text-white dark:text-[#08130e]"
                  : "text-ur-slate hover:text-ur-ink"
              }`}
            >
              {intv === "annual" ? "Annual (save 20%)" : "Monthly"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-ur-slate">
            <input
              type="checkbox"
              checked={saveMethod}
              onChange={(e) => setSaveMethod(e.target.checked)}
              className="h-4 w-4 accent-ur-forest"
            />
            Save payment method for future payments
          </label>
          <select
            aria-label="Select currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as SupportedCurrency)}
            className="h-9 rounded-[10px] border border-ur-border bg-ur-surface px-2.5 text-xs font-medium"
          >
            {Object.values(CURRENCIES).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} ({c.symbol})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Subscription Plans */}
      <div className="grid gap-5 md:grid-cols-3">
        {BILLING_PLANS.map((plan) => {
          const code = `${plan.id}_${interval}`;
          const minor = getPlanPriceMinor(plan, interval);
          const isCurrent = activeTier === plan.id;

          return (
            <Card
              key={plan.id}
              className={
                plan.highlight
                  ? "border-ur-forest ring-1 ring-ur-forest"
                  : ""
              }
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{plan.name}</CardTitle>
                  {isCurrent ? (
                    <Badge variant="emerald">Current</Badge>
                  ) : plan.highlight ? (
                    <Badge variant="forest">Popular</Badge>
                  ) : null}
                </div>
                <p className="pt-2 font-display text-3xl font-bold text-ur-ink">
                  {formatMoneyMinor(minor, currency)}
                  <span className="ml-1 text-xs font-normal text-ur-slate">
                    /{interval === "annual" ? "year" : "month"}
                  </span>
                </p>
                <CardDescription className="text-xs">{plan.tagline}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-1.5 text-xs text-ur-ink">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ur-emerald" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                {plan.id === "free" && activeTier !== "free" && !sub?.cancel_at_period_end && (
                  <div className="pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      disabled={busyCode !== null}
                      onClick={() => changePlan("free")}
                    >
                      {busyCode === "change-free" && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      )}
                      Downgrade to Free at period end
                    </Button>
                  </div>
                )}

                {plan.id !== "free" && !isCurrent && (
                  <div className="space-y-2 pt-1">
                    {sub?.provider === "stripe" && activeTier !== "free" ? (
                      <Button
                        size="sm"
                        className="w-full"
                        disabled={busyCode !== null}
                        onClick={() => changePlan(plan.id)}
                      >
                        {busyCode === `change-${plan.id}` && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        )}
                        Switch to {plan.name} ({interval})
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          className="w-full"
                          disabled={busyCode !== null}
                          onClick={() => checkoutStripe(code)}
                        >
                          {busyCode === `stripe-${code}` ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Pay with Stripe (Card / Wallets)
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full"
                          disabled={busyCode !== null}
                          onClick={() => checkoutPayPal(code)}
                        >
                          {busyCode === `paypal-${code}` && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          )}
                          Pay with PayPal
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Side-by-side Feature Comparison Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Side-by-side plan comparison</CardTitle>
          <CardDescription>
            Every restriction and usage allowance is verified server-side. Prices shown in GBP
            (converted automatically for USD, EUR, CAD at checkout).
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead>
              <tr className="border-y border-ur-border bg-ur-canvas text-ur-slate">
                <th className="px-6 py-3 font-semibold">Feature / Allowance</th>
                <th className="px-4 py-3 font-semibold">Free</th>
                <th className="px-4 py-3 font-semibold text-ur-forest">Pro</th>
                <th className="px-4 py-3 font-semibold">Premium</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ur-border">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label} className="hover:bg-ur-canvas/60">
                  <td className="px-6 py-2.5 font-medium text-ur-ink">{row.label}</td>
                  <td className="px-4 py-2.5 text-ur-slate">{row.free}</td>
                  <td className="px-4 py-2.5 font-medium text-ur-ink">{row.pro}</td>
                  <td className="px-4 py-2.5 text-ur-ink">{row.premium}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Add-on Revenue Streams */}
      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-ur-ink">
          Pay-Per-Use Credits, Packs &amp; Employer Listings
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ADDON_CATALOG.map((addon) => (
            <Card key={addon.code}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral">{addon.badge}</Badge>
                  <span className="font-display text-lg font-bold text-ur-ink">
                    {formatMoneyMinor(addon.amountGbpPence, currency)}
                  </span>
                </div>
                <CardTitle className="pt-1 text-base">{addon.name}</CardTitle>
                <CardDescription className="text-xs">{addon.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  disabled={busyCode !== null}
                  onClick={() => checkoutStripe(addon.code)}
                >
                  Stripe
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  disabled={busyCode !== null}
                  onClick={() => checkoutPayPal(addon.code)}
                >
                  PayPal
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Saved Payment Methods Metadata */}
      {(overview?.savedMethods?.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Saved payment methods</CardTitle>
            <CardDescription>
              Tokenised references only — raw card numbers and CVVs are never stored on UpwardRole.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {overview!.savedMethods.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-xl border border-ur-border bg-ur-canvas px-4 py-2.5 text-sm"
              >
                <span>
                  {m.brand ?? m.provider} •••• {m.last4 ?? "****"}
                </span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-ur-slate hover:text-ur-rose"
                  aria-label="Remove saved payment method"
                  onClick={() => removeSavedMethod(m.id)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Payment History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Billing &amp; payment history</CardTitle>
        </CardHeader>
        <CardContent>
          {(overview?.payments?.length ?? 0) === 0 ? (
            <p className="text-sm text-ur-slate">No payments recorded yet.</p>
          ) : (
            <div className="divide-y divide-ur-border text-sm">
              {overview!.payments.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="font-medium text-ur-ink">{p.product_code}</p>
                    <p className="text-xs text-ur-slate">
                      {p.provider.toUpperCase()} · {new Date(p.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ur-ink">
                      {(p.amount_minor / 100).toFixed(2)} {p.currency}
                    </span>
                    <Badge variant={p.status === "succeeded" ? "emerald" : "neutral"}>
                      {p.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-ur-slate">
        Security notice: UpwardRole never stores raw card numbers, CVVs, or payment passwords.
        Checkout is processed directly through Stripe or PayPal tokenisation.
      </p>
    </div>
  );
}
