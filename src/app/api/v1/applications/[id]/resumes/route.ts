import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { createResumeSchema } from "@/lib/resume/schemas";
import {
  DEFAULT_STYLE_OPTIONS,
  buildInitialSectionsFromProfile,
} from "@/lib/documents/ast";
import { resolveRegionConfig } from "@/lib/regional/regions";
import {
  getNextResumeVersion,
  loadConfirmedProfileForResume,
} from "@/lib/resume/server-helpers";
import { assertFeatureAccess } from "@/lib/entitlements/service";
import type { RegionCode } from "@/types/domain";

const uuidSchema = z.string().uuid();

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: applicationId } = await context.params;
    if (!uuidSchema.safeParse(applicationId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json().catch(() => ({}));
    const parsed = createResumeSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resume options.", 400);
    }

    const { data: app } = await supabase
      .from("applications")
      .select("id, job_title, target_region, region_overrides")
      .eq("id", applicationId)
      .eq("user_id", user.id)
      .single();

    if (!app) {
      throw new AppError("NOT_FOUND", "Application not found.", 404);
    }

    const regionConfig = resolveRegionConfig(
      app.target_region as RegionCode,
      app.region_overrides ?? undefined
    );
    const versionNumber = await getNextResumeVersion(supabase, user.id, applicationId);
    await assertFeatureAccess(user.id, "resume_versions_per_app", {
      currentCountOverride: versionNumber - 1,
    });
    const templateId =
      parsed.data.templateId ?? regionConfig.recommendedTemplates[0] ?? "corporate_ats";
    const title =
      parsed.data.title?.trim() ||
      `${app.job_title} — ${regionConfig.docTerm} v${versionNumber}`;

    const { data: resume, error: resumeError } = await supabase
      .from("resumes")
      .insert({
        user_id: user.id,
        application_id: applicationId,
        parent_resume_id: parsed.data.cloneFromResumeId ?? null,
        version_number: versionNumber,
        title,
        template_id: templateId,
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
      throw new AppError("INTERNAL_ERROR", resumeError?.message ?? "Create failed.", 500);
    }

    let sectionsToInsert: Array<{
      user_id: string;
      resume_id: string;
      section_type: string;
      heading: string;
      content: Record<string, unknown>;
      sort_order: number;
      is_visible: boolean;
      source_refs: unknown;
      origin: string;
      review_status: string;
    }> = [];

    if (parsed.data.cloneFromResumeId) {
      const { data: sourceSections } = await supabase
        .from("resume_sections")
        .select("*")
        .eq("resume_id", parsed.data.cloneFromResumeId)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true });

      sectionsToInsert = (sourceSections ?? []).map((s) => ({
        user_id: user.id,
        resume_id: resume.id,
        section_type: s.section_type,
        heading: s.heading,
        content: s.content ?? {},
        sort_order: s.sort_order,
        is_visible: s.is_visible,
        source_refs: s.source_refs ?? [],
        origin: s.origin,
        review_status: s.review_status,
      }));
    } else {
      const profile = await loadConfirmedProfileForResume(supabase, user.id);
      const initial = buildInitialSectionsFromProfile(profile, regionConfig);
      sectionsToInsert = initial.map((s) => ({
        user_id: user.id,
        resume_id: resume.id,
        section_type: s.section_type,
        heading: s.heading,
        content: s.content,
        sort_order: s.sort_order,
        is_visible: s.is_visible,
        source_refs: s.source_refs,
        origin: "user_entered",
        review_status: "confirmed",
      }));
    }

    const { data: sections } = await supabase
      .from("resume_sections")
      .insert(sectionsToInsert)
      .select("*")
      .order("sort_order", { ascending: true });

    await supabase
      .from("applications")
      .update({ status: "resume_in_progress", last_activity_at: new Date().toISOString() })
      .eq("id", applicationId)
      .eq("user_id", user.id);

    return jsonSuccess({ resume, sections: sections ?? [] }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
