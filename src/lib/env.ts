import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_PAYPAL_CLIENT_ID: z.string().min(1).optional(),
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  OPENAI_API_KEY: z.string().min(1).optional(),
  AI_MODEL_FAST: z.string().optional(),
  AI_MODEL_QUALITY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  PAYPAL_CLIENT_ID: z.string().min(1).optional(),
  PAYPAL_CLIENT_SECRET: z.string().min(1).optional(),
  PAYPAL_ENV: z.enum(["sandbox", "live"]).default("sandbox"),
  RESEND_API_KEY: z.string().min(1).optional(),
  ALERT_FROM_EMAIL: z.string().default("UpwardRole Alerts <alerts@upwardrole.com>"),
  CRON_SECRET: z.string().min(1).optional(),
  // Optional MFA secret hashing key (falls back to SUPABASE_SERVICE_ROLE_KEY if omitted)
  MFA_ENCRYPTION_KEY: z.string().min(16).optional(),
  // Optional Career Intelligence OAuth Integrations (GitHub / LinkedIn)
  GITHUB_OAUTH_CLIENT_ID: z.string().min(1).optional(),
  GITHUB_OAUTH_CLIENT_SECRET: z.string().min(1).optional(),
  LINKEDIN_OAUTH_CLIENT_ID: z.string().min(1).optional(),
  LINKEDIN_OAUTH_CLIENT_SECRET: z.string().min(1).optional(),
  // Optional Managed Video Provider (Daily.co / LiveKit)
  DAILY_API_KEY: z.string().min(1).optional(),
  // Optional Admin Bootstrap Secret (never auto-elevate unverified email alone)
  ADMIN_BOOTSTRAP_SECRET: z.string().min(16).optional(),
  // Optional Growth Analytics
  NEXT_PUBLIC_GA4_MEASUREMENT_ID: z.string().min(1).optional(),
});

export function getPublicEnv() {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || undefined,
    NEXT_PUBLIC_PAYPAL_CLIENT_ID:
      process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || undefined,
  });
}

export function getServerEnv() {
  return serverEnvSchema.parse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || undefined,
    NEXT_PUBLIC_PAYPAL_CLIENT_ID:
      process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID || undefined,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
    AI_MODEL_FAST: process.env.AI_MODEL_FAST || undefined,
    AI_MODEL_QUALITY: process.env.AI_MODEL_QUALITY || undefined,
    STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || undefined,
    STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || undefined,
    PAYPAL_CLIENT_ID: process.env.PAYPAL_CLIENT_ID || undefined,
    PAYPAL_CLIENT_SECRET: process.env.PAYPAL_CLIENT_SECRET || undefined,
    PAYPAL_ENV: process.env.PAYPAL_ENV === "live" ? "live" : "sandbox",
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    ALERT_FROM_EMAIL:
      process.env.ALERT_FROM_EMAIL || "UpwardRole Alerts <alerts@upwardrole.com>",
    CRON_SECRET: process.env.CRON_SECRET || undefined,
    MFA_ENCRYPTION_KEY: process.env.MFA_ENCRYPTION_KEY || undefined,
    GITHUB_OAUTH_CLIENT_ID: process.env.GITHUB_OAUTH_CLIENT_ID || undefined,
    GITHUB_OAUTH_CLIENT_SECRET: process.env.GITHUB_OAUTH_CLIENT_SECRET || undefined,
    LINKEDIN_OAUTH_CLIENT_ID: process.env.LINKEDIN_OAUTH_CLIENT_ID || undefined,
    LINKEDIN_OAUTH_CLIENT_SECRET: process.env.LINKEDIN_OAUTH_CLIENT_SECRET || undefined,
    DAILY_API_KEY: process.env.DAILY_API_KEY || undefined,
    ADMIN_BOOTSTRAP_SECRET: process.env.ADMIN_BOOTSTRAP_SECRET || undefined,
    NEXT_PUBLIC_GA4_MEASUREMENT_ID: process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID || undefined,
  });
}

export function getExpansionCapabilities() {
  return {
    github: Boolean(process.env.GITHUB_OAUTH_CLIENT_ID && process.env.GITHUB_OAUTH_CLIENT_SECRET),
    linkedin: Boolean(process.env.LINKEDIN_OAUTH_CLIENT_ID && process.env.LINKEDIN_OAUTH_CLIENT_SECRET),
    videoManaged: Boolean(process.env.DAILY_API_KEY),
    ga4: Boolean(process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID),
  };
}

export function getMfaCapabilities() {
  return {
    totp: true, // Native via Supabase Auth TOTP MFA
    email: Boolean(process.env.RESEND_API_KEY),
  };
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function getActiveAiProvider(): "gemini" | "openai" | null {
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.OPENAI_API_KEY) return "openai";
  return null;
}

export function getPaymentCapabilities() {
  return {
    stripe: Boolean(process.env.STRIPE_SECRET_KEY),
    paypal: Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET),
    resend: Boolean(process.env.RESEND_API_KEY),
  };
}
