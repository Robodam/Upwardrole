import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { getPublicEnv } from "@/lib/env";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { CURRENCIES, findCatalogItem, type SupportedCurrency } from "@/lib/billing/catalog";
import { getStripeClient } from "@/lib/billing/providers";

const checkoutSchema = z.object({
  productCode: z.string().min(2).max(80),
  currency: z.enum(["GBP", "USD", "EUR", "CAD"]).default("GBP"),
  savePaymentMethod: z.boolean().optional().default(false),
});

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = checkoutSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid checkout request.", 400);
    }

    const item = findCatalogItem(parsed.data.productCode);
    if (!item) {
      throw new AppError("NOT_FOUND", "Selected plan or add-on was not found.", 404);
    }

    const currency = parsed.data.currency as SupportedCurrency;
    const rate = CURRENCIES[currency].rateFromGbp;
    const unitAmount = Math.round(item.amountGbpPence * rate);
    const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");

    const stripe = getStripeClient();
    const isSub = item.kind === "plan";

    const session = await stripe.checkout.sessions.create({
      mode: isSub ? "subscription" : "payment",
      customer_email: user.email,
      allow_promotion_codes: true,
      billing_address_collection: "auto",
      success_url: `${appUrl}/settings/billing?status=success&provider=stripe&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/settings/billing?status=canceled`,
      metadata: {
        userId: user.id,
        productCode: parsed.data.productCode,
        currency,
      },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: currency.toLowerCase(),
            unit_amount: unitAmount,
            product_data: {
              name: item.name,
              description:
                item.kind === "plan"
                  ? item.plan.tagline
                  : item.addon.description,
            },
            ...(isSub
              ? {
                  recurring: {
                    interval: item.interval === "annual" ? "year" : "month",
                  },
                }
              : {}),
          },
        },
      ],
      ...(isSub
        ? {}
        : parsed.data.savePaymentMethod
          ? { payment_intent_data: { setup_future_usage: "off_session" } }
          : {}),
    });

    return jsonSuccess({ url: session.url, sessionId: session.id });
  } catch (err) {
    return jsonError(err);
  }
}
