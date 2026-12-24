import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError } from "@/lib/errors";
import {
  DEFAULT_ENTITLEMENTS,
  getPeriodKey,
  resolveEffectiveTier,
  type FeatureEntitlement,
  type FeatureKey,
  type ResetPeriod,
  type UsageMeter,
} from "@/lib/entitlements/definitions";
import type { PlanTier } from "@/types/domain";

export {
  DEFAULT_ENTITLEMENTS,
  getPeriodKey,
  resolveEffectiveTier,
  type FeatureEntitlement,
  type FeatureKey,
  type ResetPeriod,
  type UsageMeter,
};

export interface EntitlementSnapshot {
  tier: PlanTier;
  effectiveTier: PlanTier;
  status: string;
  billingInterval: string;
  periodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  aiCreditsBalance: number;
  features: Record<FeatureKey, FeatureEntitlement>;
  meters: UsageMeter[];
}

async function loadPlanFeatures(tier: PlanTier): Promise<Record<FeatureKey, FeatureEntitlement>> {
  const fallback = { ...DEFAULT_ENTITLEMENTS[tier] };
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("plan_entitlements")
      .select("feature_key, label, enabled, limit_value, reset_period")
      .eq("plan_id", tier);

    if (error || !data || data.length === 0) return fallback;

    for (const row of data) {
      const k = row.feature_key as FeatureKey;
      if (k in fallback) {
        fallback[k] = {
          key: k,
          label: row.label,
          enabled: Boolean(row.enabled),
          limit: row.limit_value === null ? null : Number(row.limit_value),
          resetPeriod: (row.reset_period ?? "none") as ResetPeriod,
        };
      }
    }
  } catch {
    // Use static fallback
  }
  return fallback;
}

export async function getUserEntitlements(userId: string): Promise<EntitlementSnapshot> {
  const admin = createAdminClient();
  const { data: sub } = await admin
    .from("subscriptions")
    .select(
      "plan_tier, status, billing_interval, period_end, cancel_at_period_end, ai_credits_balance"
    )
    .eq("user_id", userId)
    .maybeSingle();

  const tier: PlanTier =
    sub?.plan_tier === "premium" || sub?.plan_tier === "pro" ? sub.plan_tier : "free";
  const status = sub?.status ?? "active";
  const effectiveTier = resolveEffectiveTier(tier, status, sub?.period_end);

  const [features, appsCountRes, savedJobsRes, alertsRes, usageRowsRes] =
    await Promise.all([
      loadPlanFeatures(effectiveTier),
      admin
        .from("applications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .neq("status", "archived"),
      admin
        .from("saved_jobs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      admin
        .from("job_alerts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      admin
        .from("usage_counters")
        .select("feature_key, period_key, count")
        .eq("user_id", userId)
        .in("period_key", [getPeriodKey("daily"), getPeriodKey("monthly"), "lifetime"]),
    ]);

  const usageMap = new Map<string, number>();
  for (const row of usageRowsRes.data ?? []) {
    usageMap.set(`${row.feature_key}:${row.period_key}`, Number(row.count ?? 0));
  }

  const getUsed = (ent: FeatureEntitlement): number => {
    if (ent.key === "active_applications") return appsCountRes.count ?? 0;
    if (ent.key === "saved_jobs") return savedJobsRes.count ?? 0;
    if (ent.key === "job_alerts") return alertsRes.count ?? 0;
    const pKey = getPeriodKey(ent.resetPeriod);
    return usageMap.get(`${ent.key}:${pKey}`) ?? 0;
  };

  const meteredKeys: FeatureKey[] = [
    "active_applications",
    "resume_generations",
    "ai_assistant_messages",
    "ai_section_actions",
    "ats_semantic_checks",
    "trustcheck_runs",
    "interview_sessions",
    "saved_jobs",
    "job_alerts",
  ];

  const meters: UsageMeter[] = meteredKeys.map((k) => {
    const ent = features[k];
    const used = getUsed(ent);
    const remaining = ent.limit === null ? null : Math.max(0, ent.limit - used);
    return { ...ent, used, remaining };
  });

  return {
    tier,
    effectiveTier,
    status,
    billingInterval: sub?.billing_interval ?? "monthly",
    periodEnd: sub?.period_end ?? null,
    cancelAtPeriodEnd: Boolean(sub?.cancel_at_period_end),
    aiCreditsBalance: Number(sub?.ai_credits_balance ?? 0),
    features,
    meters,
  };
}

export async function assertFeatureAccess(
  userId: string,
  featureKey: FeatureKey,
  options?: { currentCountOverride?: number }
): Promise<{ snapshot: EntitlementSnapshot; entitlement: FeatureEntitlement; used: number }> {
  const snapshot = await getUserEntitlements(userId);
  const ent = snapshot.features[featureKey];

  if (!ent.enabled) {
    const recommendedPlan = featureKey === "instant_job_alerts" ? "Premium" : "Pro";
    throw new AppError(
      "QUOTA_EXCEEDED",
      `${ent.label} requires UpwardRole ${recommendedPlan}. Upgrade under Billing & Plans to unlock it.`,
      403,
      {
        details: {
          featureKey,
          currentPlan: snapshot.effectiveTier,
          recommendedPlan: recommendedPlan.toLowerCase(),
          upgradeUrl: "/settings/billing",
        },
      }
    );
  }

  if (ent.limit !== null) {
    const meter = snapshot.meters.find((m) => m.key === featureKey);
    const used = options?.currentCountOverride ?? meter?.used ?? 0;

    if (used >= ent.limit) {
      const creditEligible = new Set<FeatureKey>([
        "resume_generations",
        "ai_assistant_messages",
        "ai_section_actions",
        "ats_semantic_checks",
        "trustcheck_runs",
        "interview_sessions",
      ]);

      if (creditEligible.has(featureKey) && snapshot.aiCreditsBalance > 0) {
        const admin = createAdminClient();
        await admin
          .from("subscriptions")
          .update({ ai_credits_balance: Math.max(0, snapshot.aiCreditsBalance - 1) })
          .eq("user_id", userId);
        return { snapshot, entitlement: ent, used };
      }

      const periodWord =
        ent.resetPeriod === "daily"
          ? "today"
          : ent.resetPeriod === "monthly"
            ? "this month"
            : "on your current plan";

      throw new AppError(
        "QUOTA_EXCEEDED",
        `You've reached your ${snapshot.effectiveTier.toUpperCase()} allowance for ${ent.label} (${used} of ${ent.limit} ${periodWord}). Upgrade your plan or add AI credits to continue.`,
        403,
        {
          details: {
            featureKey,
            used,
            limit: ent.limit,
            resetPeriod: ent.resetPeriod,
            currentPlan: snapshot.effectiveTier,
            upgradeUrl: "/settings/billing",
          },
        }
      );
    }

    return { snapshot, entitlement: ent, used };
  }

  return { snapshot, entitlement: ent, used: 0 };
}

export async function recordFeatureUsage(userId: string, featureKey: FeatureKey) {
  try {
    const admin = createAdminClient();
    const snap = await getUserEntitlements(userId);
    const ent = snap.features[featureKey];
    const periodKey = getPeriodKey(ent.resetPeriod);

    const { data: existing } = await admin
      .from("usage_counters")
      .select("id, count")
      .eq("user_id", userId)
      .eq("feature_key", featureKey)
      .eq("period_key", periodKey)
      .maybeSingle();

    if (existing) {
      await admin
        .from("usage_counters")
        .update({
          count: Number(existing.count ?? 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
    } else {
      await admin.from("usage_counters").insert({
        user_id: userId,
        feature_key: featureKey,
        period_key: periodKey,
        count: 1,
      });
    }
  } catch {
    // Non-blocking when usage_counters table isn't migrated yet
  }
}
