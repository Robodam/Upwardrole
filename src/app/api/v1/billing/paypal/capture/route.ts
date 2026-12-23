import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { getPayPalAccessToken, getPayPalBaseUrl } from "@/lib/billing/providers";
import { fulfillVerifiedPayment } from "@/lib/billing/fulfill";

const captureSchema = z.object({
  orderId: z.string().min(4).max(100),
});

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = captureSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid PayPal order ID.", 400);
    }

    const accessToken = await getPayPalAccessToken();
    const res = await fetch(
      `${getPayPalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(parsed.data.orderId)}/capture`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!res.ok) {
      throw new AppError("INTERNAL_ERROR", "Could not capture PayPal payment.", 502);
    }

    const data = (await res.json()) as {
      id: string;
      status: string;
      purchase_units?: Array<{
        payments?: {
          captures?: Array<{
            id: string;
            status: string;
            amount?: { value: string; currency_code: string };
            custom_id?: string;
          }>;
        };
      }>;
    };

    const capture = data.purchase_units?.[0]?.payments?.captures?.[0];
    if (data.status !== "COMPLETED" || !capture || capture.status !== "COMPLETED") {
      throw new AppError("VALIDATION_ERROR", "PayPal payment has not completed.", 400);
    }

    const [customUserId, productCode] = (capture.custom_id ?? "").split("::");
    if (!customUserId || customUserId !== user.id || !productCode) {
      throw new AppError("FORBIDDEN", "Order ownership verification failed.", 403);
    }

    const amountMinor = Math.round(Number(capture.amount?.value ?? 0) * 100);
    const currency = capture.amount?.currency_code ?? "GBP";

    await fulfillVerifiedPayment({
      provider: "paypal",
      externalEventId: `paypal-capture-${capture.id}`,
      externalPaymentId: capture.id,
      eventType: "PAYMENT.CAPTURE.COMPLETED",
      userId: user.id,
      productCode,
      amountMinor,
      currency,
      payload: { orderId: data.id },
    });

    return jsonSuccess({ verified: true, captureId: capture.id });
  } catch (err) {
    return jsonError(err);
  }
}
