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
    } else if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      const admin = createAdminClient();
      await admin
        .from("subscriptions")
        .update({
          plan_tier: "free",
          status: "canceled",
          cancel_at_period_end: false,
        })
        .eq("external_subscription_id", sub.id);
    }
  } catch (err) {
    console.error("[Stripe Webhook Processing Error]", err);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
