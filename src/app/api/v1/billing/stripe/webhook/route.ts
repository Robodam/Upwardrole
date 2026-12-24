import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getServerEnv } from "@/lib/env";
import { getStripeClient } from "@/lib/billing/providers";
import { fulfillVerifiedPayment } from "@/lib/billing/fulfill";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature");
  const webhookSecret = getServerEnv().STRIPE_WEBHOOK_SECRET;

  if (!sig || !webhookSecret) {
    return NextResponse.json(
      { error: "Missing Stripe signature or webhook secret." },
      { status: 400 }
    );
  }

  let event: Stripe.Event;
  try {
    const rawBody = await request.text();
    const stripe = getStripeClient();
    event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    console.error("[Stripe Webhook Signature Failed]", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      const productCode = session.metadata?.productCode;

      if (userId && productCode) {
        await fulfillVerifiedPayment({
          provider: "stripe",
          externalEventId: event.id,
          externalPaymentId: String(session.payment_intent || session.id),
          eventType: event.type,
          userId,
          productCode,
          amountMinor: session.amount_total ?? 0,
          currency: (session.currency ?? "gbp").toUpperCase(),
          externalCustomerId:
            typeof session.customer === "string" ? session.customer : null,
          externalSubscriptionId:
            typeof session.subscription === "string" ? session.subscription : null,
          payload: { sessionId: session.id, mode: session.mode },
        });
      }
    } else if (event.type === "customer.subscription.updated") {
      const sub = event.data.object as Stripe.Subscription;
      const admin = createAdminClient();
      const mappedStatus =
        sub.status === "active" || sub.status === "trialing"
          ? sub.status
          : sub.status === "past_due"
            ? "past_due"
            : "canceled";

      const { data: existing } = await admin
        .from("subscriptions")
        .select("user_id, plan_tier")
        .eq("external_subscription_id", sub.id)
        .maybeSingle();

      const nextMetaTier = sub.metadata?.productCode?.startsWith("premium_")
        ? "premium"
        : sub.metadata?.productCode?.startsWith("pro_")
          ? "pro"
          : existing?.plan_tier;

      await admin
        .from("subscriptions")
        .update({
          ...(nextMetaTier ? { plan_tier: nextMetaTier } : {}),
          status: mappedStatus,
          cancel_at_period_end: Boolean(sub.cancel_at_period_end),
        })
        .eq("external_subscription_id", sub.id);

      if (existing?.user_id) {
        await admin.from("subscription_change_logs").insert({
          user_id: existing.user_id,
          event_type: "subscription_updated",
          from_plan: existing.plan_tier,
          to_plan: nextMetaTier ?? existing.plan_tier,
          provider: "stripe",
          reason: `Stripe status: ${sub.status}${sub.cancel_at_period_end ? " (cancel at period end)" : ""}`,
        });
      }
    } else if (event.type === "invoice.payment_failed") {
      const invoice = event.data.object as Stripe.Invoice;
      const subId =
        typeof invoice.parent?.subscription_details?.subscription === "string"
          ? invoice.parent.subscription_details.subscription
          : null;

      if (subId) {
        const admin = createAdminClient();
        const { data: existing } = await admin
          .from("subscriptions")
          .select("user_id, plan_tier")
          .eq("external_subscription_id", subId)
          .maybeSingle();

        await admin
          .from("subscriptions")
          .update({ status: "past_due" })
          .eq("external_subscription_id", subId);

        if (existing?.user_id) {
          await admin.from("subscription_change_logs").insert({
            user_id: existing.user_id,
            event_type: "payment_failed",
            from_plan: existing.plan_tier,
            to_plan: existing.plan_tier,
            provider: "stripe",
            reason: "Renewal invoice payment failed; grace period active before reverting to Free.",
          });
        }
      }
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;
      const admin = createAdminClient();
      const paymentIntentId =
        typeof charge.payment_intent === "string" ? charge.payment_intent : null;
      if (paymentIntentId) {
        await admin
          .from("payment_records")
          .update({ status: "refunded" })
          .eq("external_payment_id", paymentIntentId);
      }
    } else if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      const admin = createAdminClient();
      const { data: existing } = await admin
        .from("subscriptions")
        .select("user_id, plan_tier")
        .eq("external_subscription_id", sub.id)
        .maybeSingle();

      await admin
        .from("subscriptions")
        .update({
          plan_tier: "free",
          status: "canceled",
          cancel_at_period_end: false,
        })
        .eq("external_subscription_id", sub.id);

      if (existing?.user_id) {
        await admin.from("subscription_change_logs").insert({
          user_id: existing.user_id,
          event_type: "subscription_canceled",
          from_plan: existing.plan_tier,
          to_plan: "free",
          provider: "stripe",
          reason: "Subscription ended; reverted to Free plan with all user data preserved.",
        });
      }
    }
  } catch (err) {
    console.error("[Stripe Webhook Processing Error]", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
