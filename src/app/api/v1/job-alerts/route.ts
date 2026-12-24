import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { experienceLevelSchema } from "@/lib/applications/schemas";
import { assertFeatureAccess } from "@/lib/entitlements/service";

const createAlertSchema = z.object({
  name: z.string().min(2).max(120),
  desiredTitle: z.string().min(2).max(120),
  alternativeTitles: z.array(z.string().max(80)).max(8).optional().default([]),
  industry: z.string().max(100).nullable().optional(),
  location: z.string().max(120).nullable().optional(),
  workModes: z.array(z.enum(["onsite", "hybrid", "remote"])).optional().default([]),
  minSalary: z.number().min(0).max(1_000_000).nullable().optional(),
  employmentTypes: z.array(z.string().max(40)).optional().default([]),
  experienceLevel: experienceLevelSchema.nullable().optional(),
  sponsorshipOnly: z.boolean().optional().default(false),
  maxAgeDays: z.number().int().min(1).max(90).optional().default(14),
  frequency: z.enum(["instant", "daily", "weekly"]).default("daily"),
});

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const [alertsRes, prefsRes] = await Promise.all([
      supabase
        .from("job_alerts")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    return jsonSuccess({
      alerts: alertsRes.data ?? [],
      preferences: prefsRes.data ?? { job_alerts_enabled: false },
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = createAlertSchema.safeParse(raw);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const fieldLabel = firstIssue?.path?.length
        ? `${String(firstIssue.path.join("."))}: `
        : "";
      throw new AppError(
        "VALIDATION_ERROR",
        firstIssue
          ? `${fieldLabel}${firstIssue.message}`
          : "Please check the alert fields.",
        400,
        { details: parsed.error.flatten() }
      );
    }

    const d = parsed.data;
    await assertFeatureAccess(user.id, "job_alerts");
    if (d.frequency === "instant") {
      await assertFeatureAccess(user.id, "instant_job_alerts");
    }
    const { data, error } = await supabase
      .from("job_alerts")
      .insert({
        user_id: user.id,
        name: d.name.trim(),
        desired_title: d.desiredTitle.trim(),
        alternative_titles: d.alternativeTitles,
        industry: d.industry ?? null,
        location: d.location ?? null,
        work_modes: d.workModes,
        min_salary: d.minSalary != null ? Math.round(d.minSalary) : null,
        employment_types: d.employmentTypes,
        experience_level: d.experienceLevel ?? null,
        sponsorship_only: d.sponsorshipOnly,
        max_age_days: d.maxAgeDays,
        frequency: d.frequency,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ alert: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
