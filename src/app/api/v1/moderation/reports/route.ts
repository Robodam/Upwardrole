import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const reportSchema = z.object({
  targetType: z.enum(["post", "comment", "message", "profile", "ad", "job", "group"]),
  targetId: z.string().min(1).max(100),
  reason: z.enum([
    "harassment",
    "spam",
    "fraud",
    "impersonation",
    "discrimination",
    "inappropriate",
    "misleading",
    "copyright",
    "other",
  ]),
  details: z.string().max(1000).optional().default(""),
});

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = reportSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please select a valid report reason.", 400);
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("moderation_reports")
      .insert({
        reporter_user_id: user.id,
        target_type: parsed.data.targetType,
        target_id: parsed.data.targetId,
        reason: parsed.data.reason,
        details: parsed.data.details.trim() || null,
        status: "open",
      })
      .select("id, status, created_at")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ report: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
