import "server-only";
import Stripe from "stripe";
import { getServerEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

let stripeInstance: Stripe | null = null;

export function getStripeClient(): Stripe {
  const env = getServerEnv();
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Stripe is not configured yet. Add STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to .env.local.",
      503,
      { retryable: false }
    );
  }
  if (!stripeInstance) {
    stripeInstance = new Stripe(env.STRIPE_SECRET_KEY);
  }
  return stripeInstance;
}

export function getPayPalBaseUrl(): string {
  const env = getServerEnv();
  return env.PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

export async function getPayPalAccessToken(): Promise<string> {
  const env = getServerEnv();
  if (!env.PAYPAL_CLIENT_ID || !env.PAYPAL_CLIENT_SECRET) {
    throw new AppError(
      "INTERNAL_ERROR",
      "PayPal is not configured yet. Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET to .env.local.",
      503,
      { retryable: false }
    );
  }

  const credentials = Buffer.from(
    `${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Failed to authenticate with PayPal.",
      502,
      { retryable: true }
    );
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}
