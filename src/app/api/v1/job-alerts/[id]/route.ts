import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const uuidSchema = z.string().uuid();
const patchAlertSchema = z.object({
  isActive: z.boolean().optional(),
  frequency: z.enum(["instant", "daily", "weekly"]).optional(),
  sponsorshipOnly: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid alert ID.", 400);
    }
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchAlertSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid update.", 400);
    }

    const update: Record<string, unknown> = {};
    if (parsed.data.isActive !== undefined) update.is_active = parsed.data.isActive;
    if (parsed.data.frequency !== undefined) update.frequency = parsed.data.frequency;
    if (parsed.data.sponsorshipOnly !== undefined)
      update.sponsorship_only = parsed.data.sponsorshipOnly;

    const { data, error } = await supabase
      .from("job_alerts")
      .update(update)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !data) throw new AppError("NOT_FOUND", "Alert not found.", 404);
    return jsonSuccess({ alert: data });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid alert ID.", 400);
    }
    const { supabase, user } = await requireUser();
    await supabase.from("job_alerts").delete().eq("id", id).eq("user_id", user.id);
    return jsonSuccess({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
