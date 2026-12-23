import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const prefsSchema = z.object({
  jobAlertsEnabled: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  productUpdates: z.boolean().optional(),
  accountSecurityAlerts: z.boolean().optional(),
  marketingOptIn: z.boolean().optional(),
});

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const { data } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    return jsonSuccess({
      preferences: data ?? {
        job_alerts_enabled: false,
        email_notifications: true,
        product_updates: false,
        account_security_alerts: true,
        marketing_opt_in: false,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = prefsSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid notification preferences.", 400);
    }

    const update: Record<string, unknown> = { user_id: user.id };
    if (parsed.data.jobAlertsEnabled !== undefined)
      update.job_alerts_enabled = parsed.data.jobAlertsEnabled;
    if (parsed.data.emailNotifications !== undefined)
      update.email_notifications = parsed.data.emailNotifications;
    if (parsed.data.productUpdates !== undefined)
      update.product_updates = parsed.data.productUpdates;
    if (parsed.data.accountSecurityAlerts !== undefined)
      update.account_security_alerts = parsed.data.accountSecurityAlerts;
    if (parsed.data.marketingOptIn !== undefined)
      update.marketing_opt_in = parsed.data.marketingOptIn;

    const { data, error } = await supabase
      .from("notification_preferences")
      .upsert(update, { onConflict: "user_id" })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ preferences: data });
  } catch (err) {
    return jsonError(err);
  }
}
