import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "@/lib/notifications/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const trialSchema = z.object({
  planTier: z.enum(["pro", "premium"]),
  consentAccepted: z.literal(true, {
    errorMap: () => ({
      message: "Please confirm you understand the 30-day free trial terms before starting.",
    }),
  }),
});

/**
 * Starts a transparent, zero-charge 30-day free trial (once per user account).
 * Never silently charges a card — clearly marks trial_ends_at and prompts upgrade before expiry.
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = trialSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid trial request.",
        400
      );
    }

    const admin = createAdminClient();
    const { data: sub } = await admin
      .from("subscriptions")
      .select("plan_tier, status, has_used_trial")
      .eq("user_id", user.id)
      .maybeSingle();

    if (sub?.has_used_trial) {
      throw new AppError(
        "CONFLICT",
        "Your account has already used its one-time 30-day free trial.",
        409
      );
    }
    if (sub?.plan_tier && sub.plan_tier !== "free" && sub.status === "active") {
      throw new AppError(
        "CONFLICT",
        "You already have an active paid subscription.",
        409
      );
    }

    const now = new Date();
    const trialEnds = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await admin.from("subscriptions").upsert(
      {
        user_id: user.id,
        plan_tier: parsed.data.planTier,
        status: "trialing",
        billing_interval: "monthly",
        period_start: now.toISOString(),
        period_end: trialEnds.toISOString(),
        trial_started_at: now.toISOString(),
        trial_ends_at: trialEnds.toISOString(),
        has_used_trial: true,
        cancel_at_period_end: true, // Never auto-charge without explicit checkout consent
      },
      { onConflict: "user_id" }
    );

    await admin.from("subscription_change_logs").insert({
      user_id: user.id,
      event_type: "trial_started",
      from_plan: sub?.plan_tier ?? "free",
      to_plan: parsed.data.planTier,
      reason: "User started 30-day free trial with explicit consent (no auto-charge).",
    });

    await createNotification({
      userId: user.id,
      category: "subscription",
      title: `Your 30-day ${parsed.data.planTier.toUpperCase()} trial is active`,
      body: `Enjoy full ${parsed.data.planTier.toUpperCase()} access until ${trialEnds.toLocaleDateString()}. You will not be charged automatically.`,
      href: "/settings/billing",
    });

    return jsonSuccess({
      planTier: parsed.data.planTier,
      status: "trialing",
      trialEndsAt: trialEnds.toISOString(),
    });
  } catch (err) {
    return jsonError(err);
  }
}
