import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { interviewEvaluationOutputSchema } from "@/lib/ai/schemas";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();
const answerBodySchema = z.object({
  answerText: z.string().min(10).max(5000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; qId: string }> }
) {
  try {
    const { id: sessionId, qId } = await context.params;
    if (!uuidSchema.safeParse(sessionId).success || !uuidSchema.safeParse(qId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid identifier.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = answerBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Please write at least 10 characters for your answer.",
        400
      );
    }

    const { data: question } = await supabase
      .from("interview_questions")
      .select("id, question_text, category, sort_order, session_id")
      .eq("id", qId)
      .eq("session_id", sessionId)
      .eq("user_id", user.id)
      .single();

    if (!question) throw new AppError("NOT_FOUND", "Question not found.", 404);

    const answerText = parsed.data.answerText.trim();
    const wordCount = answerText.split(/\s+/).filter(Boolean).length;

    // Persist user answer FIRST so nothing is ever lost if AI fails
    const { data: answer, error: ansErr } = await supabase
      .from("interview_answers")
      .upsert(
        {
          user_id: user.id,
          question_id: qId,
          answer_text: answerText,
          word_count: wordCount,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "question_id" }
      )
      .select("*")
      .single();

    if (ansErr || !answer) {
      throw new AppError("INTERNAL_ERROR", ansErr?.message ?? "Save failed.", 500);
    }

    const evaluation = await runStructuredWorkflow({
      userId: user.id,
      workflow: "interview_evaluator",
      tier: "fast",
      systemPrompt: `You are UpwardRole's supportive Interview Evaluator.
Evaluate the candidate's answer constructively across relevance, clarity, specificity, structure, and evidence (1-5 formative scale).
Provide concrete STAR breakdown notes (situation, task, action, result), 1-3 strengths, and 1-2 focused improvements.
Never promise hiring outcomes.
Return ONLY valid JSON:
{
  "relevanceScore": 1-5,
  "clarityScore": 1-5,
  "specificityScore": 1-5,
  "structureScore": 1-5,
  "evidenceScore": 1-5,
  "starBreakdown": { "situation": "...", "task": "...", "action": "...", "result": "..." },
  "strengths": ["..."],
  "improvements": ["..."],
  "suggestedRewriteOutline": "..."
}`,
      userPrompt: `Question (${question.category}): ${question.question_text}\n\nCandidate answer:\n${answerText}`,
      schema: interviewEvaluationOutputSchema,
      timeoutMs: 25_000,
    });

    const { data: feedback, error: fbErr } = await supabase
      .from("interview_feedback")
      .upsert(
        {
          user_id: user.id,
          answer_id: answer.id,
          relevance_score: evaluation.relevanceScore,
          clarity_score: evaluation.clarityScore,
          specificity_score: evaluation.specificityScore,
          structure_score: evaluation.structureScore,
          evidence_score: evaluation.evidenceScore,
          star_breakdown: evaluation.starBreakdown,
          strengths: evaluation.strengths,
          improvements: evaluation.improvements,
          suggested_rewrite_outline: evaluation.suggestedRewriteOutline ?? null,
        },
        { onConflict: "answer_id" }
      )
      .select("*")
      .single();

    if (fbErr) throw new AppError("INTERNAL_ERROR", fbErr.message, 500);

    await supabase
      .from("interview_sessions")
      .update({ current_question_index: question.sort_order })
      .eq("id", sessionId)
      .eq("user_id", user.id);

    return jsonSuccess({ answer, feedback });
  } catch (err) {
    return jsonError(err);
  }
}
