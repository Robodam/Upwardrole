import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { rewriteProposalSchema } from "@/lib/ai/schemas";
import { detectUngroundedMetrics } from "@/lib/ai/validator";
import { aiSectionActionSchema } from "@/lib/resume/schemas";
import { assertFeatureAccess, recordFeatureUsage } from "@/lib/entitlements/service";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();

const ACTION_INSTRUCTIONS: Record<string, string> = {
  professional: "Polish tone to sound confident, credible, and professional.",
  concise: "Shorten without losing concrete facts or relevant keywords.",
  clarity: "Clarify structure and phrasing so a hiring manager can scan quickly.",
  transferable: "Highlight transferable skills and outcomes honestly without claiming direct role experience not present.",
  deduplicate: "Remove repetitive phrasing and varied weak verb openings.",
  tailor: "Align phrasing naturally with the target job requirements using ONLY facts in the provided text.",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; secId: string }> }
) {
  try {
    const { id: resumeId, secId } = await context.params;
    if (!uuidSchema.safeParse(resumeId).success || !uuidSchema.safeParse(secId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid identifier.", 400);
    }

    const { supabase, user } = await requireUser();
    await assertFeatureAccess(user.id, "ai_section_actions");
    const raw = await request.json();
    const parsed = aiSectionActionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid AI action request.", 400);
    }

    const { data: resume } = await supabase
      .from("resumes")
      .select("id, application_id, target_region")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!resume) throw new AppError("NOT_FOUND", "Resume not found.", 404);

    const { data: reqs } = await supabase
      .from("job_requirements")
      .select("title")
      .eq("application_id", resume.application_id)
      .eq("user_id", user.id)
      .limit(12);

    const systemPrompt = `You are UpwardRole's Resume Editor Assistant.
Goal: ${ACTION_INSTRUCTIONS[parsed.data.action]}
Target region: ${resume.target_region}.
CRITICAL RULES:
- NEVER invent employers, skills, credentials, dates, or numerical metrics.
- Return ONLY a JSON object with:
  { "original": "...", "proposed": "...", "explanation": "short reason", "changedFactsWarning": boolean }`;

    const proposal = await runStructuredWorkflow({
      userId: user.id,
      workflow: `resume_action_${parsed.data.action}`,
      tier: "fast",
      systemPrompt,
      userPrompt: `Target job requirements (context only): ${(reqs ?? []).map((r) => r.title).join("; ")}\n\nText to improve:\n${parsed.data.targetText}`,
      schema: rewriteProposalSchema,
      timeoutMs: 25_000,
    });

    const ungroundedMetrics = detectUngroundedMetrics(proposal.proposed, [
      parsed.data.targetText,
    ]);

    await recordFeatureUsage(user.id, "ai_section_actions");

    return jsonSuccess({
      proposal: {
        ...proposal,
        original: parsed.data.targetText,
        changedFactsWarning:
          proposal.changedFactsWarning || ungroundedMetrics.length > 0,
        ungroundedMetrics,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
