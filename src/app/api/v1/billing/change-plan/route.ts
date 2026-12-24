import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { findCatalogItem } from "@/lib/billing/catalog";
import { getStripeClient } from "@/lib/billing/providers";

const changeSchema = z.object({
  targetPlan: z.enum(["free", "pro", "premium"]),
  interval: z.enum(["monthly", "annual"]).default("monthly"),
});

const TIER_RANK: Record<string, number> = { free: 0, pro: 1, premium: 2 };

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = changeSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid plan change request.", 400);
    }

    const { targetPlan, interval } = parsed.data;
    const admin = createAdminClient();

    const { data: current } = await admin
      .from("subscriptions")
      .select(
        "plan_tier, status, billing_interval, provider, external_subscription_id, period_end, currency"
      )
      .eq("user_id", user.id)
      .maybeSingle();

    const fromPlan = current?.plan_tier ?? "free";
    if (fromPlan === targetPlan && current?.billing_interval === interval) {
      throw new AppError("VALIDATION_ERROR", "You are already on that plan and interval.", 400);
    }

    const isDowngrade = (TIER_RANK[targetPlan] ?? 0) < (TIER_RANK[fromPlan] ?? 0);

    // Downgrading to Free schedules cancellation at period end so paid access stays intact
    if (targetPlan === "free") {
      if (current?.provider === "stripe" && current.external_subscription_id) {
        const stripe = getStripeClient();
        await stripe.subscriptions.update(current.external_subscription_id, {
          cancel_at_period_end: true,
        });
      }

      await admin
        .from("subscriptions")
        .update({ cancel_at_period_end: true })
        .eq("user_id", user.id);

      await admin
        .from("subscription_change_logs")
        .insert({
          user_id: user.id,
          event_type: "downgrade_scheduled",
          from_plan: fromPlan,
          to_plan: "free",
          provider: current?.provider ?? null,
          reason: "User scheduled downgrade to Free at end of billing period. All data preserved.",
        });

      return jsonSuccess({
        changed: false,
        scheduledDowngrade: true,
        periodEnd: current?.period_end ?? null,
        message:
          "Downgrade scheduled for the end of your current paid period. Your CVs, profiles, and applications will remain completely intact.",
      });
    }

    // Active Stripe subscription -> update directly with proration; otherwise require Checkout
    if (current?.provider === "stripe" && current.external_subscription_id) {
      const catalogItem = findCatalogItem(`${targetPlan}_${interval}`);
      if (!catalogItem || catalogItem.kind !== "plan") {
        throw new AppError("NOT_FOUND", "Target plan not found.", 404);
      }

      const stripe = getStripeClient();
      const stripeSub = await stripe.subscriptions.retrieve(
        current.external_subscription_id
      );
      const firstItem = stripeSub.items.data[0];
      if (!firstItem) {
        throw new AppError("INTERNAL_ERROR", "Could not locate active subscription item.", 500);
      }

      const productId =
        typeof firstItem.price.product === "string"
          ? firstItem.price.product
          : firstItem.price.product.id;

      await stripe.subscriptions.update(current.external_subscription_id, {
        cancel_at_period_end: false,
        proration_behavior: isDowngrade ? "none" : "create_prorations",
        items: [
          {
            id: firstItem.id,
            price_data: {
              currency: (current.currency ?? "GBP").toLowerCase(),
              product: productId,
              unit_amount: catalogItem.amountGbpPence,
              recurring: { interval: interval === "annual" ? "year" : "month" },
            },
          },
        ],
        metadata: {
          userId: user.id,
          productCode: `${targetPlan}_${interval}`,
        },
      });

      await admin
        .from("subscriptions")
        .update({
          plan_tier: targetPlan,
          billing_interval: interval,
          cancel_at_period_end: false,
          status: "active",
        })
        .eq("user_id", user.id);

      await admin
        .from("subscription_change_logs")
        .insert({
          user_id: user.id,
          event_type: isDowngrade ? "downgraded" : "upgraded",
          from_plan: fromPlan,
          to_plan: targetPlan,
          provider: "stripe",
          reason: isDowngrade ? "Switched to lower tier" : "Upgraded with proration",
        });

      return jsonSuccess({
        changed: true,
        planTier: targetPlan,
        interval,
        message: isDowngrade
          ? `Your plan has been updated to ${targetPlan.toUpperCase()}. Existing data remains safely stored.`
          : `Upgraded to ${targetPlan.toUpperCase()}! Your new allowances are now active.`,
      });
    }

    // No existing Stripe subscription — instruct client to proceed through verified checkout
    return jsonSuccess({
      changed: false,
      requiresCheckout: true,
      productCode: `${targetPlan}_${interval}`,
      message: "Complete secure checkout to activate this subscription.",
    });
  } catch (err) {
    return jsonError(err);
  }
}
