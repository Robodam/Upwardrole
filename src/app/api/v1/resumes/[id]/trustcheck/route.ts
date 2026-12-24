import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { trustCheckIssueOutputSchema } from "@/lib/ai/schemas";
import { runDeterministicTrustCheck } from "@/lib/trustcheck";
import { assertFeatureAccess, recordFeatureUsage } from "@/lib/entitlements/service";
import type { ExperienceItem } from "@/lib/documents/ast";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();
const llmTrustCheckOutputSchema = z.object({
  issues: z.array(trustCheckIssueOutputSchema).max(12),
});

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: resumeId } = await context.params;
    if (!uuidSchema.safeParse(resumeId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resume ID.", 400);
    }

    const { supabase, user } = await requireUser();
    await assertFeatureAccess(user.id, "trustcheck_runs");

    const { data: resume } = await supabase
      .from("resumes")
      .select("id, revision")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!resume) throw new AppError("NOT_FOUND", "Resume not found.", 404);

    const [sectionsRes, expRes, achRes, certRes] = await Promise.all([
      supabase
        .from("resume_sections")
        .select("*")
        .eq("resume_id", resumeId)
        .eq("user_id", user.id),
      supabase
        .from("experiences")
        .select("job_title, employer, start_date, end_date, responsibilities")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
      supabase
        .from("achievements")
        .select("statement, metric_value")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
      supabase
        .from("certifications")
        .select("name, issuer, verification_status")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
    ]);

    const sections = sectionsRes.data ?? [];
    const summarySec = sections.find((s) => s.section_type === "summary");
    const expSec = sections.find((s) => s.section_type === "experience");

    const summaryText = String(summarySec?.content?.text ?? "");
    const expItems = (Array.isArray(expSec?.content?.items)
      ? expSec.content.items
      : []) as ExperienceItem[];

    const deterministicIssues = runDeterministicTrustCheck({
      summaryText,
      experiences: expItems,
      unverifiedCertifications: (certRes.data ?? []).filter(
        (c) => c.verification_status === "unverified"
      ),
    });

    // Optional LLM credibility layer (gracefully degrades if AI unavailable)
    let aiIssues: typeof deterministicIssues = [];
    try {
      const llmResult = await runStructuredWorkflow({
        userId: user.id,
        workflow: "trustcheck",
        tier: "fast",
        systemPrompt: `You are UpwardRole's TrustCheck auditor.
Compare the candidate's draft CV text against their confirmed Career Profile source records.
Flag ONLY genuine issues:
- unsupported_claim (claims not supported by profile records)
- metric_mismatch (numbers/percentages not present in source records)
- vague_claim (unsubstantiated hype phrases)
Keep findings constructive and concise. Return ONLY JSON: { "issues": [{ "issueType", "severity", "title", "explanation", "flaggedText?", "suggestedCorrection?" }] }`,
        userPrompt: JSON.stringify({
          draftSummary: summaryText,
          draftExperiences: expItems,
          confirmedExperiences: expRes.data ?? [],
          confirmedAchievements: achRes.data ?? [],
        }),
        schema: llmTrustCheckOutputSchema,
        timeoutMs: 25_000,
      });
      aiIssues = llmResult.issues;
    } catch {
      // Deterministic checks still persist reliably even if AI is unavailable
    }

    const allIssues = [...deterministicIssues, ...aiIssues];
    const highCount = allIssues.filter((i) => i.severity === "high").length;
    const medCount = allIssues.filter((i) => i.severity === "medium").length;
    const status =
      highCount > 0 ? "needs_review" : medCount > 0 ? "warnings" : "passed";

    const { data: report, error: reportError } = await supabase
      .from("trustcheck_reports")
      .insert({
        user_id: user.id,
        resume_id: resumeId,
        resume_revision: resume.revision,
        summary: {
          total: allIssues.length,
          high: highCount,
          medium: medCount,
          low: allIssues.filter((i) => i.severity === "low").length,
        },
        open_high_count: highCount,
        status,
      })
      .select("*")
      .single();

    if (reportError || !report) {
      throw new AppError("INTERNAL_ERROR", reportError?.message ?? "Report failed.", 500);
    }

    let insertedIssues: unknown[] = [];
    if (allIssues.length > 0) {
      const { data } = await supabase
        .from("trustcheck_issues")
        .insert(
          allIssues.map((issue) => ({
            user_id: user.id,
            report_id: report.id,
            resume_section_id:
              issue.issueType === "vague_claim" ? summarySec?.id ?? null : expSec?.id ?? null,
            issue_type: issue.issueType,
            severity: issue.severity,
            title: issue.title,
            explanation: issue.explanation,
            flagged_text: issue.flaggedText ?? null,
            suggested_correction: issue.suggestedCorrection ?? null,
            resolution: "open",
          }))
        )
        .select("*");
      insertedIssues = data ?? [];
    }

    await recordFeatureUsage(user.id, "trustcheck_runs");
    return jsonSuccess({ report: { ...report, trustcheck_issues: insertedIssues } });
  } catch (err) {
    return jsonError(err);
  }
}
