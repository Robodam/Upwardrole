import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { getPublicEnv } from "@/lib/env";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { CURRENCIES, findCatalogItem, type SupportedCurrency } from "@/lib/billing/catalog";
import { getPayPalAccessToken, getPayPalBaseUrl } from "@/lib/billing/providers";

const paypalOrderSchema = z.object({
  productCode: z.string().min(2).max(80),
  currency: z.enum(["GBP", "USD", "EUR", "CAD"]).default("GBP"),
});

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = paypalOrderSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid PayPal checkout request.", 400);
    }

    const item = findCatalogItem(parsed.data.productCode);
    if (!item) {
      throw new AppError("NOT_FOUND", "Selected plan or add-on was not found.", 404);
    }

    const currency = parsed.data.currency as SupportedCurrency;
    const rate = CURRENCIES[currency].rateFromGbp;
    const value = ((item.amountGbpPence / 100) * rate).toFixed(2);
    const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");

    const accessToken = await getPayPalAccessToken();
    const res = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        intent: "CAPTURE",
        purchase_units: [
          {
            custom_id: `${user.id}::${parsed.data.productCode}`,
            description: item.name,
            amount: {
              currency_code: currency,
              value,
            },
          },
        ],
        application_context: {
          brand_name: "UpwardRole",
          return_url: `${appUrl}/settings/billing?provider=paypal&productCode=${encodeURIComponent(parsed.data.productCode)}`,
          cancel_url: `${appUrl}/settings/billing?status=canceled`,
        },
      }),
    });

    if (!res.ok) {
      throw new AppError("INTERNAL_ERROR", "PayPal order creation failed.", 502, {
        retryable: true,
      });
    }

    const order = (await res.json()) as {
      id: string;
      links?: Array<{ rel: string; href: string }>;
    };
    const approveUrl = order.links?.find((l) => l.rel === "approve")?.href;

    return jsonSuccess({ orderId: order.id, url: approveUrl ?? null });
  } catch (err) {
    return jsonError(err);
  }
}
