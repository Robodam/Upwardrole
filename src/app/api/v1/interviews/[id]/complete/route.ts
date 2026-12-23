import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { runStructuredWorkflow } from "@/lib/ai/client";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();
const reportSchema = z.object({
  overallReadinessNote: z.string().min(10).max(800),
  strengths: z.array(z.string()).min(1).max(6),
  improvementAreas: z.array(z.string()).min(1).max(6),
  practiceQuestions: z.array(z.string()).min(1).max(6),
});

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: sessionId } = await context.params;
    if (!uuidSchema.safeParse(sessionId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid session ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { data: session } = await supabase
      .from("interview_sessions")
      .select("id, job_title")
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .single();

    if (!session) throw new AppError("NOT_FOUND", "Session not found.", 404);

    const { data: questions } = await supabase
      .from("interview_questions")
      .select("question_text, category, interview_answers(answer_text, interview_feedback(strengths, improvements))")
      .eq("session_id", sessionId)
      .eq("user_id", user.id);

    const finalReport = await runStructuredWorkflow({
      userId: user.id,
      workflow: "interview_final_report",
      tier: "fast",
      systemPrompt: `You are UpwardRole's Interview Coach.
Synthesise a calm, constructive preparation report based on the candidate's mock interview responses and feedback.
Avoid guaranteeing interview success.
Return ONLY valid JSON:
{
  "overallReadinessNote": "...",
  "strengths": ["..."],
  "improvementAreas": ["..."],
  "practiceQuestions": ["..."]
}`,
      userPrompt: JSON.stringify({ role: session.job_title, qa: questions ?? [] }),
      schema: reportSchema,
      timeoutMs: 25_000,
    });

    const { data: updated, error } = await supabase
      .from("interview_sessions")
      .update({
        status: "completed",
        final_report: finalReport,
        completed_at: new Date().toISOString(),
      })
      .eq("id", sessionId)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    return jsonSuccess({ session: updated });
  } catch (err) {
    return jsonError(err);
  }
}
