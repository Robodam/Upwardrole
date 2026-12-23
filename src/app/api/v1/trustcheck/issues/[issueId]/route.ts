import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const uuidSchema = z.string().uuid();
const patchIssueSchema = z.object({
  resolution: z.enum(["open", "accepted", "rejected", "resolved_manual"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ issueId: string }> }
) {
  try {
    const { issueId } = await context.params;
    if (!uuidSchema.safeParse(issueId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid issue ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchIssueSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resolution value.", 400);
    }

    const { data: issue, error } = await supabase
      .from("trustcheck_issues")
      .update({
        resolution: parsed.data.resolution,
        resolved_at: parsed.data.resolution === "open" ? null : new Date().toISOString(),
      })
      .eq("id", issueId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !issue) {
      throw new AppError("NOT_FOUND", "TrustCheck issue not found.", 404);
    }

    // Recalculate open_high_count on parent report
    const { count } = await supabase
      .from("trustcheck_issues")
      .select("id", { count: "exact", head: true })
      .eq("report_id", issue.report_id)
      .eq("user_id", user.id)
      .eq("severity", "high")
      .eq("resolution", "open");

    await supabase
      .from("trustcheck_reports")
      .update({ open_high_count: count ?? 0 })
      .eq("id", issue.report_id)
      .eq("user_id", user.id);

    return jsonSuccess({ issue, openHighCount: count ?? 0 });
  } catch (err) {
    return jsonError(err);
  }
}
