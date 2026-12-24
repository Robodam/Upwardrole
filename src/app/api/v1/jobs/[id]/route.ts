import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { createVacancySchema } from "@/lib/marketplace/schemas";

const uuidSchema = z.string().uuid();

function stripPrivateFields<T extends Record<string, unknown>>(
  row: T,
  currentUserId: string | null
) {
  const { posted_by_user_id, ...publicFields } = row;
  return {
    ...publicFields,
    canEdit: Boolean(currentUserId && posted_by_user_id === currentUserId),
  };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid vacancy ID.", 400);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: vacancy, error } = await supabase
      .from("job_vacancies")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    if (!vacancy) throw new AppError("NOT_FOUND", "Vacancy not found.", 404);

    if (
      vacancy.status !== "published" &&
      (!user || vacancy.posted_by_user_id !== user.id)
    ) {
      throw new AppError("NOT_FOUND", "Vacancy not found.", 404);
    }

    return jsonSuccess({ vacancy: stripPrivateFields(vacancy, user?.id ?? null) });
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
      throw new AppError("VALIDATION_ERROR", "Invalid vacancy ID.", 400);
    }

    const { supabase, user } = await requireUser();

    // Load vacancy first to verify exact poster ownership server-side
    const { data: existing, error: fetchErr } = await supabase
      .from("job_vacancies")
      .select("id, posted_by_user_id, sponsorship_status")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) throw new AppError("INTERNAL_ERROR", fetchErr.message, 500);
    if (!existing) throw new AppError("NOT_FOUND", "Vacancy not found.", 404);

    if (existing.posted_by_user_id !== user.id) {
      throw new AppError(
        "FORBIDDEN",
        "Only the user who posted this job vacancy can edit it.",
        403
      );
    }

    const raw = await request.json();
    const parsed = createVacancySchema.safeParse(raw);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      const fieldLabel = firstIssue?.path?.length
        ? `${String(firstIssue.path.join("."))}: `
        : "";
      throw new AppError(
        "VALIDATION_ERROR",
        firstIssue
          ? `${fieldLabel}${firstIssue.message}`
          : "Please check the vacancy fields.",
        400,
        { details: parsed.error.flatten() }
      );
    }

    const input = parsed.data;

    // Never allow employer edits to self-grant `verified_sponsor` or `is_sponsored_listing`
    const nextSponsorshipStatus =
      existing.sponsorship_status === "verified_sponsor"
        ? "verified_sponsor"
        : input.sponsorshipDeclared === "yes"
          ? "employer_reported"
          : "not_verified";

    const isHourly = input.salaryPeriod === "hourly";
    const hasDecimalRate =
      isHourly ||
      (input.salaryMin != null && !Number.isInteger(input.salaryMin)) ||
      (input.salaryMax != null && !Number.isInteger(input.salaryMax));
    const exactRateLine =
      hasDecimalRate && (input.salaryMin != null || input.salaryMax != null)
        ? `Pay rate: ${input.salaryCurrency} ${input.salaryMin != null ? input.salaryMin.toFixed(2) : "?"}–${input.salaryMax != null ? input.salaryMax.toFixed(2) : "?"}${isHourly ? " per hour" : ""}`
        : null;

    // Replace any previous auto-appended Pay rate line cleanly so repeated edits never duplicate it
    const cleanedDescription = input.jobDescription
      .replace(/\n\nPay rate:.*$/i, "")
      .trim();
    const storedDescription = exactRateLine
      ? `${cleanedDescription}\n\n${exactRateLine}`
      : cleanedDescription;

    const { data: updated, error: updateErr } = await supabase
      .from("job_vacancies")
      .update({
        job_title: input.jobTitle.trim(),
        company_name: input.companyName.trim(),
        company_description: input.companyDescription.trim(),
        company_website: input.companyWebsite?.trim() || null,
        industry: input.industry.trim(),
        job_description: storedDescription,
        responsibilities: input.responsibilities,
        required_qualifications: input.requiredQualifications,
        required_experience: input.requiredExperience ?? null,
        required_skills: input.requiredSkills,
        experience_level: input.experienceLevel ?? null,
        employment_type: input.employmentType,
        salary_min: input.salaryMin != null ? Math.round(input.salaryMin) : null,
        salary_max: input.salaryMax != null ? Math.round(input.salaryMax) : null,
        salary_currency: input.salaryCurrency,
        location: input.location.trim(),
        region: input.region,
        work_mode: input.workMode,
        deadline: input.deadline ?? null,
        application_method: input.applicationMethod,
        external_apply_url: input.externalApplyUrl?.trim() || null,
        sponsorship_declared: input.sponsorshipDeclared,
        sponsorship_status: nextSponsorshipStatus,
        sponsorship_note: input.sponsorshipNote ?? null,
      })
      .eq("id", id)
      .eq("posted_by_user_id", user.id)
      .select("*")
      .single();

    if (updateErr) throw new AppError("INTERNAL_ERROR", updateErr.message, 500);
    return jsonSuccess({ vacancy: stripPrivateFields(updated, user.id) });
  } catch (err) {
    return jsonError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid vacancy ID.", 400);
    }

    const { supabase, user } = await requireUser();

    const { data: existing, error: fetchErr } = await supabase
      .from("job_vacancies")
      .select("id, posted_by_user_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) throw new AppError("INTERNAL_ERROR", fetchErr.message, 500);
    if (!existing) throw new AppError("NOT_FOUND", "Vacancy not found.", 404);

    if (existing.posted_by_user_id !== user.id) {
      throw new AppError(
        "FORBIDDEN",
        "Only the user who posted this job vacancy can delete it.",
        403
      );
    }

    const { error: deleteErr } = await supabase
      .from("job_vacancies")
      .delete()
      .eq("id", id)
      .eq("posted_by_user_id", user.id);

    if (deleteErr) throw new AppError("INTERNAL_ERROR", deleteErr.message, 500);
    return jsonSuccess({ deleted: true });
  } catch (err) {
    return jsonError(err);
  }
}
