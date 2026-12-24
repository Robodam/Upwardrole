import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { runDeterministicAtsCheck } from "@/lib/ats";
import {
  buildResumeAstFromRows,
  extractPlainTextFromAst,
} from "@/lib/documents/ast";
import { resolveRegionConfig } from "@/lib/regional/regions";
import { semanticAtsOutputSchema } from "@/lib/resume/schemas";
import { assertFeatureAccess, recordFeatureUsage } from "@/lib/entitlements/service";
import type { RegionCode } from "@/types/domain";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();
const atsBodySchema = z.object({
  includeSemantic: z.boolean().optional().default(false),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: resumeId } = await context.params;
    if (!uuidSchema.safeParse(resumeId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resume ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json().catch(() => ({}));
    const body = atsBodySchema.safeParse(raw);
    const includeSemantic = body.success ? body.data.includeSemantic : false;
    if (includeSemantic) {
      await assertFeatureAccess(user.id, "ats_semantic_checks");
    }

    const { data: resume } = await supabase
      .from("resumes")
      .select("*")
      .eq("id", resumeId)
      .eq("user_id", user.id)
      .single();

    if (!resume) throw new AppError("NOT_FOUND", "Resume not found.", 404);

    const [sectionsRes, reqRes, appRes, expRes, skillRes, achRes] = await Promise.all([
      supabase
        .from("resume_sections")
        .select("*")
        .eq("resume_id", resumeId)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("job_requirements")
        .select("title, priority, keywords")
        .eq("application_id", resume.application_id)
        .eq("user_id", user.id),
      supabase
        .from("applications")
        .select("jd_hash, job_title, job_description")
        .eq("id", resume.application_id)
        .eq("user_id", user.id)
        .single(),
      supabase
        .from("experiences")
        .select("job_title, employer, responsibilities")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
      supabase
        .from("skills")
        .select("name, evidence_summary")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
      supabase
        .from("achievements")
        .select("statement")
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
    ]);

    const sections = sectionsRes.data ?? [];
    const region = resolveRegionConfig(
      resume.target_region as RegionCode,
      resume.region_snapshot ?? undefined
    );
    const ast = buildResumeAstFromRows(resume, sections, region);
    const resumeText = extractPlainTextFromAst(ast);
    const jdKeywords = (reqRes.data ?? []).flatMap((r) => r.keywords ?? []);
    const confirmedProfileText = [
      ...(expRes.data ?? []).flatMap((e) => [
        e.job_title,
        e.employer,
        ...(e.responsibilities ?? []),
      ]),
      ...(skillRes.data ?? []).flatMap((s) => [s.name, s.evidence_summary ?? ""]),
      ...(achRes.data ?? []).map((a) => a.statement),
    ].join(" ");

    const det = runDeterministicAtsCheck({
      resumeText,
      sectionTypesPresent: ast.sections.map((s) => s.sectionType),
      hasContactEmail: Boolean(ast.contact.email?.trim()),
      hasPhoneOrLocation: Boolean(
        ast.contact.phone?.trim() || ast.contact.location?.trim()
      ),
      jdKeywords,
      confirmedProfileText,
      region,
    });

    let requirementScore: number | null = null;
    let recommendations: Array<{
      title: string;
      explanation: string;
      priority: string;
    }> = [
      ...det.formattingFindings.map((f) => ({
        title: "Formatting check",
        explanation: f,
        priority: "high",
      })),
      ...det.spellingHints.map((s) => ({
        title: `Regional spelling (${region.spellingLocale})`,
        explanation: `Consider "${s.prefer}" instead of "${s.found}".`,
        priority: "low",
      })),
    ];

    let scoringMode: "deterministic" | "hybrid" = "deterministic";

    if (includeSemantic && (reqRes.data?.length ?? 0) > 0) {
      const semantic = await runStructuredWorkflow({
        userId: user.id,
        workflow: "ats_semantic",
        tier: "fast",
        systemPrompt: `You are UpwardRole's ATS Semantic Coverage Analyzer.
Assess how clearly the candidate's CV reflects the target job requirements.
NEVER encourage stuffing unsupported keywords that are absent from the candidate's real background.
Return ONLY JSON: { "requirementScore": 0-100, "recommendations": [{ "title": "...", "explanation": "...", "priority": "high"|"medium"|"low" }] }`,
        userPrompt: JSON.stringify({
          role: appRes.data?.job_title,
          requirements: reqRes.data,
          missingSupportedKeywords: det.missingKeywords.filter(
            (m) => m.status === "supported_in_profile"
          ),
          resumeText: resumeText.slice(0, 12_000),
        }),
        schema: semanticAtsOutputSchema,
        timeoutMs: 25_000,
      });

      requirementScore = semantic.requirementScore;
      recommendations = [...recommendations, ...semantic.recommendations];
      scoringMode = "hybrid";
      await recordFeatureUsage(user.id, "ats_semantic_checks");
    }

    const overallEstimate =
      requirementScore !== null
        ? Math.round(
            det.formattingScore * 0.25 +
              det.keywordScore * 0.3 +
              requirementScore * 0.35 +
              det.contentQualityScore * 0.1
          )
        : Math.round(
            det.formattingScore * 0.4 +
              det.keywordScore * 0.4 +
              det.contentQualityScore * 0.2
          );

    const { data: report, error } = await supabase
      .from("ats_reports")
      .insert({
        user_id: user.id,
        resume_id: resumeId,
        resume_revision: resume.revision,
        jd_hash: appRes.data?.jd_hash ?? null,
        overall_estimate: overallEstimate,
        formatting_score: det.formattingScore,
        keyword_score: det.keywordScore,
        requirement_score: requirementScore,
        content_quality_score: det.contentQualityScore,
        matched_keywords: det.matchedKeywords,
        missing_keywords: det.missingKeywords,
        formatting_findings: det.formattingFindings,
        recommendations,
        scoring_mode: scoringMode,
        methodology_version: scoringMode === "hybrid" ? "v1.0-hybrid" : det.methodologyVersion,
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    return jsonSuccess({ report, disclaimer: det.disclaimer });
  } catch (err) {
    return jsonError(err);
  }
}
