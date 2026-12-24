import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { detectUngroundedMetrics } from "@/lib/ai/validator";
import { createResumeSchema, resumeComposerOutputSchema } from "@/lib/resume/schemas";
import {
  DEFAULT_STYLE_OPTIONS,
  buildInitialSectionsFromProfile,
  type ExperienceItem,
} from "@/lib/documents/ast";
import { resolveRegionConfig } from "@/lib/regional/regions";
import {
  getNextResumeVersion,
  loadConfirmedProfileForResume,
} from "@/lib/resume/server-helpers";
import { assertFeatureAccess, recordFeatureUsage } from "@/lib/entitlements/service";
import type { RegionCode } from "@/types/domain";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();

const COMPOSER_SYSTEM_PROMPT = `You are UpwardRole's Resume Studio Composer.
Tailor a clear, concise, ATS-conscious summary and bullet wording using ONLY the candidate's provided profile facts and approved requirement matches.

CRITICAL ANTI-FABRICATION RULES:
1. NEVER invent employers, job titles, dates, degrees, certifications, skills, or numbers/metrics.
2. Every rewritten bullet must preserve the factual truth of the candidate's original role.
3. Follow the requested regional spelling locale (e.g. en-GB: optimise, organisation, programme; en-US: optimize, organization, program).
4. Highlight transferable skills honestly without claiming direct experience the candidate does not have.
5. Keep bullets crisp, action-led, and free of clichés.

Return ONLY valid JSON:
{
  "summary": "2-3 sentence tailored summary",
  "experienceRewrites": [
    { "index": 0, "bullets": ["bullet 1", "bullet 2"] }
  ],
  "skillsOrder": ["skill1", "skill2"],
  "tailoringNotes": ["short note explaining what was emphasised"]
}`;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: applicationId } = await context.params;
    if (!uuidSchema.safeParse(applicationId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const rawBody = await request.json().catch(() => ({}));
    const bodyOpts = createResumeSchema.safeParse(rawBody);
    const requestedTemplateId = bodyOpts.success ? bodyOpts.data.templateId : undefined;

    const { supabase, user } = await requireUser();
    await assertFeatureAccess(user.id, "resume_generations");

    const { data: app } = await supabase
      .from("applications")
      .select("id, job_title, company_name, job_description, target_region, region_overrides")
      .eq("id", applicationId)
      .eq("user_id", user.id)
      .single();

    if (!app) {
      throw new AppError("NOT_FOUND", "Application not found.", 404);
    }

    const [profile, reqRes, matchRes] = await Promise.all([
      loadConfirmedProfileForResume(supabase, user.id),
      supabase
        .from("job_requirements")
        .select("title, priority, category, keywords")
        .eq("application_id", applicationId)
        .eq("user_id", user.id),
      supabase
        .from("evidence_matches")
        .select("classification, rationale, source_refs")
        .eq("application_id", applicationId)
        .eq("user_id", user.id)
        .neq("review_status", "rejected"),
    ]);

    const regionConfig = resolveRegionConfig(
      app.target_region as RegionCode,
      app.region_overrides ?? undefined
    );

    const baseSections = buildInitialSectionsFromProfile(profile, regionConfig);
    const expSection = baseSections.find((s) => s.section_type === "experience");
    const baseExpItems = ((expSection?.content?.items ?? []) as ExperienceItem[]);

    const sourceCorpus = [
      profile.professionalSummary,
      ...profile.experiences.flatMap((e) => [e.job_title, e.employer, ...(e.responsibilities ?? [])]),
      ...profile.achievements.map((a) => a.statement),
      ...profile.skills.map((s) => s.name),
    ];

    const aiDraft = await runStructuredWorkflow({
      userId: user.id,
      workflow: "resume_composer",
      tier: "quality",
      systemPrompt: COMPOSER_SYSTEM_PROMPT,
      userPrompt: JSON.stringify({
        targetRole: app.job_title,
        company: app.company_name,
        targetRegion: regionConfig.code,
        spellingLocale: regionConfig.spellingLocale,
        docTerm: regionConfig.docTerm,
        requirements: reqRes.data ?? [],
        approvedMatches: matchRes.data ?? [],
        candidateSummary: profile.professionalSummary,
        experiences: baseExpItems.map((item, index) => ({
          index,
          title: item.title,
          employer: item.employer,
          bullets: item.bullets,
        })),
        skills: profile.skills.map((s) => s.name),
      }),
      schema: resumeComposerOutputSchema,
      timeoutMs: 45_000,
    });

    // Apply AI rewrites onto base AST sections cleanly, checking for ungrounded metrics
    const ungroundedWarnings: string[] = [];
    const summaryFlags = detectUngroundedMetrics(aiDraft.summary, sourceCorpus);
    if (summaryFlags.length > 0) ungroundedWarnings.push(...summaryFlags);

    const mergedSections = baseSections.map((sec) => {
      if (sec.section_type === "summary" && aiDraft.summary.trim()) {
        return {
          ...sec,
          content: { text: aiDraft.summary.trim() },
          origin: "ai_rewritten",
          review_status: "pending_review",
        };
      }
      if (sec.section_type === "experience" && aiDraft.experienceRewrites?.length) {
        const updatedItems = baseExpItems.map((item, idx) => {
          const rewrite = aiDraft.experienceRewrites?.find((r) => r.index === idx);
          if (!rewrite || rewrite.bullets.length === 0) return item;
          for (const b of rewrite.bullets) {
            const flags = detectUngroundedMetrics(b, sourceCorpus);
            if (flags.length > 0) ungroundedWarnings.push(...flags);
          }
          return { ...item, bullets: rewrite.bullets };
        });
        return {
          ...sec,
          content: { items: updatedItems },
          origin: "ai_rewritten",
          review_status: "pending_review",
        };
      }
      return { ...sec, origin: "user_entered", review_status: "confirmed" };
    });

    const versionNumber = await getNextResumeVersion(supabase, user.id, applicationId);
    const { data: resume, error: resumeError } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        application_id: applicationId,
        version_number: versionNumber,
        title: `${app.job_title} — Tailored ${regionConfig.docTerm} v${versionNumber}`,
        template_id:
          requestedTemplateId ?? regionConfig.recommendedTemplates[0] ?? "corporate_ats",
        target_region: app.target_region,
        region_snapshot: regionConfig,
        style_options: DEFAULT_STYLE_OPTIONS,
        is_locked: false,
        is_primary: versionNumber === 1,
        revision: 1,
      })
      .select("*")
      .single();

    if (resumeError || !resume) {
      throw new AppError("INTERNAL_ERROR", resumeError?.message ?? "Save failed.", 500);
    }

    const { data: sections } = await supabase
      .from("resume_sections")
      .insert(
        mergedSections.map((s) => ({
          user_id: user.id,
          resume_id: resume.id,
          section_type: s.section_type,
          heading: s.heading,
          content: s.content,
          sort_order: s.sort_order,
          is_visible: s.is_visible,
          source_refs: s.source_refs,
          origin: s.origin,
          review_status: s.review_status,
        }))
      )
      .select("*")
      .order("sort_order", { ascending: true });

    await supabase
      .from("applications")
      .update({ status: "resume_in_progress", last_activity_at: new Date().toISOString() })
      .eq("id", applicationId)
      .eq("user_id", user.id);

    await recordFeatureUsage(user.id, "resume_generations");

    return jsonSuccess(
      {
        resume,
        sections: sections ?? [],
        tailoringNotes: aiDraft.tailoringNotes ?? [],
        ungroundedMetricWarnings: Array.from(new Set(ungroundedWarnings)),
      },
      201
    );
  } catch (err) {
    return jsonError(err);
  }
}
