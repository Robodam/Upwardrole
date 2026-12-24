import { requireUser } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { createVacancySchema } from "@/lib/marketplace/schemas";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim();
    const region = searchParams.get("region");
    const workMode = searchParams.get("workMode");
    const employmentType = searchParams.get("employmentType");
    const sponsorship = searchParams.get("sponsorship");
    const minSalary = searchParams.get("minSalary");
    const industry = searchParams.get("industry");

    let query = supabase
      .from("job_vacancies")
      .select("*")
      .eq("status", "published")
      .order("is_sponsored_listing", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(60);

    if (region && region !== "all") query = query.eq("region", region);
    if (workMode && workMode !== "all") query = query.eq("work_mode", workMode);
    if (employmentType && employmentType !== "all")
      query = query.eq("employment_type", employmentType);
    if (industry && industry !== "all") query = query.ilike("industry", `%${industry}%`);
    if (sponsorship === "licensed") {
      query = query.in("sponsorship_status", ["verified_sponsor", "employer_reported"]);
    } else if (sponsorship === "verified") {
      query = query.eq("sponsorship_status", "verified_sponsor");
    }
    if (minSalary && !Number.isNaN(Number(minSalary)) && Number(minSalary) >= 0) {
      query = query.gte("salary_max", Math.floor(Number(minSalary)));
    }
    if (q) {
      const safe = q.replace(/[%_,]/g, "");
      if (safe) {
        query = query.or(
          `job_title.ilike.%${safe}%,company_name.ilike.%${safe}%,location.ilike.%${safe}%`
        );
      }
    }

    const { data: vacancies, error } = await query;
    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    // Attach saved flags if authenticated (public browse stays safe when signed out)
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let savedIds: string[] = [];
    if (user && vacancies && vacancies.length > 0) {
      const { data: saved } = await supabase
        .from("saved_jobs")
        .select("vacancy_id")
        .eq("user_id", user.id);
      savedIds = (saved ?? []).map((s) => s.vacancy_id);
    }

    const safeVacancies = (vacancies ?? []).map((v) => {
      const { posted_by_user_id, ...rest } = v as Record<string, unknown>;
      return {
        ...rest,
        canEdit: Boolean(user && posted_by_user_id === user.id),
      };
    });

    return jsonSuccess({ vacancies: safeVacancies, savedIds });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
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
        {
          details: parsed.error.flatten(),
        }
      );
    }

    const input = parsed.data;
    // Never auto-verify an employer's own declaration — always mark as employer_reported or not_verified
    const sponsorshipStatus =
      input.sponsorshipDeclared === "yes" ? "employer_reported" : "not_verified";

    // Preserve exact decimal hourly rates cleanly in description while storing integer DB bounds
    const isHourly = input.salaryPeriod === "hourly";
    const hasDecimalRate =
      isHourly ||
      (input.salaryMin != null && !Number.isInteger(input.salaryMin)) ||
      (input.salaryMax != null && !Number.isInteger(input.salaryMax));
    const exactRateLine =
      hasDecimalRate && (input.salaryMin != null || input.salaryMax != null)
        ? `Pay rate: ${input.salaryCurrency} ${input.salaryMin != null ? input.salaryMin.toFixed(2) : "?"}–${input.salaryMax != null ? input.salaryMax.toFixed(2) : "?"}${isHourly ? " per hour" : ""}`
        : null;
    const storedDescription =
      exactRateLine && !input.jobDescription.includes(exactRateLine)
        ? `${input.jobDescription.trim()}\n\n${exactRateLine}`
        : input.jobDescription.trim();

    const { data: vacancy, error } = await supabase
      .from("job_vacancies")
      .insert({
        posted_by_user_id: user.id,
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
        sponsorship_status: sponsorshipStatus,
        sponsorship_note: input.sponsorshipNote ?? null,
        is_sponsored_listing: false, // Paid sponsored flag set strictly server-side via billing
        status: "published",
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ vacancy }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
