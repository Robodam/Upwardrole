import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { patchResumeSchema } from "@/lib/resume/schemas";
import { resolveRegionConfig } from "@/lib/regional/regions";
import type { RegionCode } from "@/types/domain";

const uuidSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resume ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const { data: resume, error } = await supabase
      .from("resumes")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (error || !resume) {
      throw new AppError("NOT_FOUND", "Resume not found.", 404);
    }

    const [sectionsRes, atsRes, trustRes, versionsRes, reqRes, appRes] = await Promise.all([
      supabase
        .from("resume_sections")
        .select("*")
        .eq("resume_id", id)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("ats_reports")
        .select("*")
        .eq("resume_id", id)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("trustcheck_reports")
        .select("*, trustcheck_issues(*)")
        .eq("resume_id", id)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("resumes")
        .select("id, version_number, title, is_locked, revision, last_exported_at, updated_at")
        .eq("application_id", resume.application_id)
        .eq("user_id", user.id)
        .order("version_number", { ascending: false }),
      supabase
        .from("job_requirements")
        .select("keywords")
        .eq("application_id", resume.application_id)
        .eq("user_id", user.id),
      supabase
        .from("applications")
        .select("id, job_title, company_name, job_description, target_region")
        .eq("id", resume.application_id)
        .eq("user_id", user.id)
        .single(),
    ]);

    const jdKeywords = (reqRes.data ?? []).flatMap((r) => r.keywords ?? []);

    return jsonSuccess({
      resume,
      sections: sectionsRes.data ?? [],
      latestAtsReport: atsRes.data?.[0] ?? null,
      latestTrustCheckReport: trustRes.data?.[0] ?? null,
      versions: versionsRes.data ?? [],
      jdKeywords,
      application: appRes.data ?? null,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resume ID.", 400);
    }

    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = patchResumeSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid resume update.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const { data: current } = await supabase
      .from("resumes")
      .select("id, revision, is_locked, style_options")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!current) {
      throw new AppError("NOT_FOUND", "Resume not found.", 404);
    }
    if (current.is_locked) {
      throw new AppError(
        "CONFLICT",
        "This resume version is locked. Create a new editable draft version to make changes.",
        409
      );
    }
    if (current.revision !== parsed.data.expectedRevision) {
      throw new AppError(
        "CONFLICT",
        "This resume was updated in another tab. Reload latest changes or save as a new version.",
        409
      );
    }

    const update: Record<string, unknown> = {
      revision: current.revision + 1,
    };
    if (parsed.data.title !== undefined) update.title = parsed.data.title.trim();
    if (parsed.data.templateId !== undefined) update.template_id = parsed.data.templateId;
    if (parsed.data.targetRegion !== undefined) {
      update.target_region = parsed.data.targetRegion;
      update.region_snapshot = resolveRegionConfig(parsed.data.targetRegion as RegionCode);
    }
    if (parsed.data.styleOptions !== undefined) {
      update.style_options = {
        ...(current.style_options ?? {}),
        ...parsed.data.styleOptions,
      };
    }

    const { data: updated, error } = await supabase
      .from("resumes")
      .update(update)
      .eq("id", id)
      .eq("user_id", user.id)
      .eq("revision", parsed.data.expectedRevision)
      .select("*")
      .single();

    if (error || !updated) {
      throw new AppError("CONFLICT", "Revision conflict while saving.", 409);
    }

    if (parsed.data.sectionOrder?.length) {
      await Promise.all(
        parsed.data.sectionOrder.map((secId, idx) =>
          supabase
            .from("resume_sections")
            .update({ sort_order: idx })
            .eq("id", secId)
            .eq("resume_id", id)
            .eq("user_id", user.id)
        )
      );
    }

    return jsonSuccess({ resume: updated });
  } catch (err) {
    return jsonError(err);
  }
}
