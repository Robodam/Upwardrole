import type { PlanTier } from "@/types/domain";

export type BillingInterval = "monthly" | "annual";
export type SupportedCurrency = "GBP" | "USD" | "EUR" | "CAD";

export interface CurrencyMeta {
  code: SupportedCurrency;
  symbol: string;
  rateFromGbp: number;
}

export const CURRENCIES: Record<SupportedCurrency, CurrencyMeta> = {
  GBP: { code: "GBP", symbol: "£", rateFromGbp: 1 },
  USD: { code: "USD", symbol: "$", rateFromGbp: 1.27 },
  EUR: { code: "EUR", symbol: "€", rateFromGbp: 1.17 },
  CAD: { code: "CAD", symbol: "C$", rateFromGbp: 1.72 },
};

export interface BillingPlan {
  id: PlanTier;
  name: string;
  tagline: string;
  monthlyGbpPence: number;
  annualGbpPence: number; // ~20% savings billed annually
  highlight?: boolean;
  features: string[];
}

export const BILLING_PLANS: BillingPlan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "For building your first tailored application.",
    monthlyGbpPence: 0,
    annualGbpPence: 0,
    features: [
      "Reusable Career Profile",
      "1 tailored CV / Resume",
      "Core ATS-conscious templates",
      "Deterministic ATS checks",
      "Basic job matching & marketplace browse",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For active job seekers applying across multiple roles.",
    monthlyGbpPence: 999,
    annualGbpPence: 9588, // £7.99/mo equivalent
    highlight: true,
    features: [
      "All 5 ATS-conscious templates",
      "Multiple independent CV versions",
      "AI-powered CV optimisation & TrustCheck",
      "Full semantic ATS & Evidence Matcher",
      "Interview Coach with STAR feedback",
      "Selectable PDF & semantic DOCX export",
      "Custom Job Alerts (Daily / Weekly)",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    tagline: "For intensive or international career moves.",
    monthlyGbpPence: 1999,
    annualGbpPence: 19188, // £15.99/mo equivalent
    features: [
      "Everything in Pro",
      "Expanded AI credits & priority routing",
      "Advanced TrustCheck & metric-drift audits",
      "Instant Job Alerts & sponsorship filters",
      "Full mock interview reports & history",
      "Multi-region CV snapshots (9 countries)",
    ],
  },
];

export interface AddonProduct {
  code: string;
  name: string;
  description: string;
  productType: "ai_credits" | "one_time_service" | "employer_listing";
  amountGbpPence: number;
  creditsGranted?: number;
  badge: string;
}

export const ADDON_CATALOG: AddonProduct[] = [
  {
    code: "credits_50",
    name: "50 AI Credit Pack",
    description: "Pay-as-you-go credits for extra CV rewrites, job matches, and mock interview evaluations.",
    productType: "ai_credits",
    amountGbpPence: 499,
    creditsGranted: 50,
    badge: "Pay-per-use",
  },
  {
    code: "credits_200",
    name: "200 AI Credit Pack",
    description: "Best-value credit bundle for heavy application sprints — never expires.",
    productType: "ai_credits",
    amountGbpPence: 1499,
    creditsGranted: 200,
    badge: "Best value",
  },
  {
    code: "cv_audit_pack",
    name: "One-Time CV Optimisation Pack",
    description: "Full tailored rewrite bundle, semantic ATS audit, and TrustCheck review without a subscription.",
    productType: "one_time_service",
    amountGbpPence: 1299,
    creditsGranted: 40,
    badge: "One-time",
  },
  {
    code: "interview_intensive",
    name: "Interview Prep Sprint",
    description: "30 extra role-specific mock interview questions with deep STAR coaching evaluations.",
    productType: "one_time_service",
    amountGbpPence: 999,
    creditsGranted: 30,
    badge: "One-time",
  },
  {
    code: "employer_featured_listing",
    name: "Featured Employer Job Listing",
    description: "Publish a clearly labelled Sponsored vacancy at the top of the Job Marketplace for 30 days.",
    productType: "employer_listing",
    amountGbpPence: 4900,
    badge: "For Employers",
  },
];

export function formatMoneyMinor(
  gbpPence: number,
  currency: SupportedCurrency = "GBP"
): string {
  const meta = CURRENCIES[currency];
  const converted = (gbpPence / 100) * meta.rateFromGbp;
  if (converted === 0) return `${meta.symbol}0`;
  return `${meta.symbol}${converted.toFixed(2)}`;
}

export function getPlanPriceMinor(plan: BillingPlan, interval: BillingInterval): number {
  return interval === "annual" ? plan.annualGbpPence : plan.monthlyGbpPence;
}

export function findCatalogItem(
  code: string
):
  | { kind: "plan"; plan: BillingPlan; interval: BillingInterval; amountGbpPence: number; name: string }
  | { kind: "addon"; addon: AddonProduct; amountGbpPence: number; name: string }
  | null {
  const addon = ADDON_CATALOG.find((a) => a.code === code);
  if (addon) {
    return {
      kind: "addon",
      addon,
      amountGbpPence: addon.amountGbpPence,
      name: addon.name,
    };
  }

  for (const plan of BILLING_PLANS) {
    if (plan.id === "free") continue;
    if (code === `${plan.id}_monthly`) {
      return {
        kind: "plan",
        plan,
        interval: "monthly",
        amountGbpPence: plan.monthlyGbpPence,
        name: `UpwardRole ${plan.name} (Monthly)`,
      };
    }
    if (code === `${plan.id}_annual`) {
      return {
        kind: "plan",
        plan,
        interval: "annual",
        amountGbpPence: plan.annualGbpPence,
        name: `UpwardRole ${plan.name} (Annual)`,
      };
    }
  }

  return null;
}
