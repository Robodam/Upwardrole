import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const feedbackSchema = z.object({
  featureArea: z.string().min(2).max(80),
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().min(5).max(2000),
});

function classifyFeedback(comment: string): string {
  const lower = comment.toLowerCase();
  if (/bug|error|crash|broken|doesn't work|fail/.test(lower)) return "bug";
  if (/slow|lag|loading|performance/.test(lower)) return "performance";
  if (/add|feature|wish|would love|suggest/.test(lower)) return "feature_request";
  if (/confusing|hard to|usability|layout|button/.test(lower)) return "usability";
  if (/great|love|amazing|helpful|thank/.test(lower)) return "positive";
  return "complaint_or_general";
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = feedbackSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please enter at least 5 characters of feedback.", 400);
    }

    const admin = createAdminClient();
    const aiCategory = classifyFeedback(parsed.data.comment);
    const { data, error } = await admin
      .from("feedback_submissions")
      .insert({
        user_id: user.id,
        feature_area: parsed.data.featureArea,
        rating: parsed.data.rating ?? null,
        comment: parsed.data.comment.trim(),
        ai_category: aiCategory,
      })
      .select("id, ai_category, created_at")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ feedback: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
