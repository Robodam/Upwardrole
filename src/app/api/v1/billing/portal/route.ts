import { requireUser } from "@/lib/auth/require-user";
import { getPublicEnv } from "@/lib/env";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { getStripeClient } from "@/lib/billing/providers";

export async function POST() {
  try {
    const { supabase, user } = await requireUser();
    const { data: sub } = await supabase
      .from("subscriptions")
      .select("external_customer_id, external_subscription_id, provider")
      .eq("user_id", user.id)
      .single();

    if (!sub?.external_customer_id || sub.provider !== "stripe") {
      throw new AppError(
        "VALIDATION_ERROR",
        "No active Stripe billing customer found for this account yet.",
        400
      );
    }

    const stripe = getStripeClient();
    const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
    const session = await stripe.billingPortal.sessions.create({
      customer: sub.external_customer_id,
      return_url: `${appUrl}/settings/billing`,
    });

    return jsonSuccess({ url: session.url });
  } catch (err) {
    return jsonError(err);
  }
}
