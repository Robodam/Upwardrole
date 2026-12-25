import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const feedbackSchema = z.object({
  featureArea: z.string().min(2).max(80),
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().max(2000).optional().default(""),
  interactionEvent: z.string().max(80).optional(),
});

function classifyFeedback(comment: string, rating?: number): string {
  const lower = comment.toLowerCase();
  if (/bug|error|crash|broken|doesn't work|fail/.test(lower)) return "bug";
  if (/slow|lag|loading|performance/.test(lower)) return "performance";
  if (/add|feature|wish|would love|suggest/.test(lower)) return "feature_request";
  if (/confusing|hard to|usability|layout|button/.test(lower)) return "usability";
  if (/great|love|amazing|helpful|thank/.test(lower)) return "positive";
  if (typeof rating === "number" && rating >= 4) return "positive";
  if (typeof rating === "number" && rating <= 2) return "usability";
  return "general";
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = feedbackSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please select a star rating or enter feedback.", 400);
    }

    const trimmed = parsed.data.comment.trim();
    if (!parsed.data.rating && trimmed.length < 3) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Select a 1–5 star rating or share a brief reason.",
        400
      );
    }

    const admin = createAdminClient();
    const aiCategory = classifyFeedback(trimmed, parsed.data.rating);

    const payload: Record<string, unknown> = {
      user_id: user.id,
      feature_area: parsed.data.featureArea,
      rating: parsed.data.rating ?? null,
      comment: trimmed,
      ai_category: aiCategory,
      interaction_event: parsed.data.interactionEvent ?? null,
    };

    let { data, error } = await admin
      .from("feedback_submissions")
      .insert(payload)
      .select("id, ai_category, created_at")
      .single();

    // Graceful fallback before migration 0009 adds interaction_event
    if (error?.code === "42703") {
      const fb = await admin
        .from("feedback_submissions")
        .insert({
          user_id: user.id,
          feature_area: parsed.data.featureArea,
          rating: parsed.data.rating ?? null,
          comment: trimmed || `Rated ${parsed.data.rating}/5`,
          ai_category: aiCategory,
        })
        .select("id, ai_category, created_at")
        .single();
      data = fb.data;
      error = fb.error;
    }

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    // Log cooldown event (ignore if table not yet migrated)
    try {
      await admin.from("feedback_prompt_events").insert({
        user_id: user.id,
        feature_key: parsed.data.featureArea,
        outcome: "submitted",
      });
    } catch {
      // Ignore
    }

    return jsonSuccess({ feedback: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
