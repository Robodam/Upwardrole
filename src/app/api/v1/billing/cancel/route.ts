import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeClient } from "@/lib/billing/providers";

const cancelSchema = z.object({
  immediate: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json().catch(() => ({}));
    const parsed = cancelSchema.safeParse(raw);
    const immediate = parsed.success ? parsed.data.immediate : false;

    const { data: sub } = await supabase
      .from("subscriptions")
      .select("plan_tier, provider, external_subscription_id")
      .eq("user_id", user.id)
      .single();

    if (!sub || sub.plan_tier === "free") {
      throw new AppError("VALIDATION_ERROR", "You are already on the Free plan.", 400);
    }

    if (sub.provider === "stripe" && sub.external_subscription_id) {
      const stripe = getStripeClient();
      if (immediate) {
        await stripe.subscriptions.cancel(sub.external_subscription_id);
      } else {
        await stripe.subscriptions.update(sub.external_subscription_id, {
          cancel_at_period_end: true,
        });
      }
    }

    const admin = createAdminClient();
    await admin
      .from("subscriptions")
      .update(
        immediate
          ? { plan_tier: "free", status: "canceled", cancel_at_period_end: false }
          : { cancel_at_period_end: true }
      )
      .eq("user_id", user.id);

    return jsonSuccess({
      canceled: immediate,
      cancelAtPeriodEnd: !immediate,
    });
  } catch (err) {
    return jsonError(err);
  }
}
