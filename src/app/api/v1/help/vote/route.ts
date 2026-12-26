import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const voteSchema = z.object({
  articleSlug: z.string().min(2).max(100),
  helpful: z.boolean(),
});

/**
 * Separate "Was this guide helpful?" vote endpoint (distinct from 1–5 star
 * feature-visit ratings stored in feedback_submissions).
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = voteSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid help vote payload.", 400);
    }

    const admin = createAdminClient();
    const { error } = await admin.from("help_article_votes").insert({
      article_slug: parsed.data.articleSlug,
      user_id: user.id,
      helpful: parsed.data.helpful,
    });
    if (error && error.code !== "42P01") {
      throw new AppError("INTERNAL_ERROR", error.message, 500);
    }

    return jsonSuccess({ recorded: true, helpful: parsed.data.helpful }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
