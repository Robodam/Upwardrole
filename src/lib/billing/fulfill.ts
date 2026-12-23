import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { findCatalogItem } from "@/lib/billing/catalog";
import type { PlanTier } from "@/types/domain";

/**
 * Idempotent fulfillment executed strictly AFTER server-side webhook or
 * provider capture verification — NEVER called from untrusted client flags.
 */
export async function fulfillVerifiedPayment(params: {
  provider: "stripe" | "paypal";
  externalEventId: string;
  externalPaymentId: string;
  eventType: string;
  userId: string;
  productCode: string;
  amountMinor: number;
  currency: string;
  receiptUrl?: string | null;
  externalCustomerId?: string | null;
  externalSubscriptionId?: string | null;
  payload?: Record<string, unknown>;
}) {
  const admin = createAdminClient();

  // Deduplicate webhook events using unique external_event_id
  const { error: eventErr } = await admin.from("billing_events").insert({
    provider: params.provider,
    external_event_id: params.externalEventId,
    event_type: params.eventType,
    processed: false,
    payload: params.payload ?? {},
  });

  if (eventErr && eventErr.code === "23505") {
    return { duplicate: true };
  }

  const item = findCatalogItem(params.productCode);

  await admin.from("payment_records").upsert(
    {
      user_id: params.userId,
      provider: params.provider,
      external_payment_id: params.externalPaymentId,
      product_code: params.productCode,
      product_type:
        item?.kind === "plan" ? "subscription" : item?.addon.productType ?? "one_time_service",
      amount_minor: params.amountMinor,
      currency: params.currency.toUpperCase(),
      status: "succeeded",
      receipt_url: params.receiptUrl ?? null,
      metadata: { source: params.eventType },
    },
    { onConflict: "external_payment_id" }
  );

  if (item?.kind === "plan") {
    const periodStart = new Date();
    const periodEnd = new Date(periodStart);
    if (item.interval === "annual") {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }

    await admin.from("subscriptions").upsert(
      {
        user_id: params.userId,
        plan_tier: item.plan.id as PlanTier,
        status: "active",
        billing_interval: item.interval,
        provider: params.provider,
        currency: params.currency.toUpperCase(),
        period_start: periodStart.toISOString(),
        period_end: periodEnd.toISOString(),
        cancel_at_period_end: false,
        external_customer_id: params.externalCustomerId ?? null,
        external_subscription_id: params.externalSubscriptionId ?? null,
      },
      { onConflict: "user_id" }
    );
  } else if (item?.kind === "addon" && item.addon.creditsGranted) {
    const { data: current } = await admin
      .from("subscriptions")
      .select("ai_credits_balance")
      .eq("user_id", params.userId)
      .single();

    await admin
      .from("subscriptions")
      .update({
        ai_credits_balance:
          (current?.ai_credits_balance ?? 0) + item.addon.creditsGranted,
      })
      .eq("user_id", params.userId);
  }

  await admin
    .from("billing_events")
    .update({ processed: true })
    .eq("external_event_id", params.externalEventId);

  return { duplicate: false };
}
