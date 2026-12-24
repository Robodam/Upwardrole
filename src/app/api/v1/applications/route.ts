import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import {
  applicationStatusSchema,
  createApplicationSchema,
  regionCodeSchema,
} from "@/lib/applications/schemas";
import { computeJdHash } from "@/lib/applications/hash";
import { assertFeatureAccess } from "@/lib/entitlements/service";

export async function GET(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const regionParam = searchParams.get("region");
    const queryText = searchParams.get("q")?.trim();

    let query = supabase
      .from("applications")
      .select(
        "id, job_title, company_name, target_region, experience_level, status, jd_hash, last_activity_at, created_at, updated_at, job_requirements(count), resumes(id, version_number, title, updated_at)"
      )
      .eq("user_id", user.id)
      .order("last_activity_at", { ascending: false });

    if (statusParam && statusParam !== "all") {
      const parsedStatus = applicationStatusSchema.safeParse(statusParam);
      if (parsedStatus.success) {
        query = query.eq("status", parsedStatus.data);
      }
    }

    if (regionParam && regionParam !== "all") {
      const parsedRegion = regionCodeSchema.safeParse(regionParam);
      if (parsedRegion.success) {
        query = query.eq("target_region", parsedRegion.data);
      }
    }

    if (queryText) {
      const escaped = queryText.replace(/[%_,]/g, "");
      if (escaped.length > 0) {
        query = query.or(
          `job_title.ilike.%${escaped}%,company_name.ilike.%${escaped}%`
        );
      }
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    return jsonSuccess({ applications: data ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    await assertFeatureAccess(user.id, "active_applications");
    const raw = await request.json();
    const parsed = createApplicationSchema.safeParse(raw);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please check the application details.", 400, {
        details: parsed.error.flatten(),
      });
    }

    const input = parsed.data;
    const jdHash = input.jobDescription.trim()
      ? computeJdHash(input.jobDescription)
      : null;

    const { data, error } = await supabase
      .from("applications")
      .insert({
        user_id: user.id,
        job_title: input.jobTitle.trim(),
        company_name: input.companyName?.trim() || null,
        job_description: input.jobDescription.trim(),
        job_url: input.jobUrl?.trim() || null,
        target_region: input.targetRegion,
        experience_level: input.experienceLevel ?? null,
        status: "draft",
        jd_hash: jdHash,
        last_activity_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) {
      throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
    }

    return jsonSuccess({ application: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
