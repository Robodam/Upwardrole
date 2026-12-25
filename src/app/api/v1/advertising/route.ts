import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserEntitlements } from "@/lib/entitlements/service";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const createAdSchema = z.object({
  name: z.string().min(2).max(120),
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(600),
  destinationUrl: z.string().url().max(400),
  mediaUrl: z.string().url().max(600).nullable().optional(),
  ctaLabel: z.string().min(2).max(30).default("Learn more"),
  targetLocation: z.string().max(120).optional().default(""),
  targetIndustry: z.string().max(120).optional().default(""),
  budgetGbp: z.number().min(0).max(100_000).optional().default(0),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const entitlements = await getUserEntitlements(user.id);
    const activeLimit = entitlements.features.sponsored_ads_limit.limit ?? 2;

    const { data, error } = await admin
      .from("advertising_campaigns")
      .select("*")
      .eq("owner_user_id", user.id)
      .order("created_at", { ascending: false });

    const campaigns = error?.code === "42P01" ? [] : data ?? [];
    const activeCount = campaigns.filter((c) => c.status === "active").length;

    return jsonSuccess({
      campaigns,
      allowance: {
        tier: entitlements.effectiveTier,
        activeCount,
        activeLimit,
        remaining: Math.max(0, activeLimit - activeCount),
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = createAdSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Please check the campaign fields.",
        400
      );
    }

    const entitlements = await getUserEntitlements(user.id);
    const activeLimit = entitlements.features.sponsored_ads_limit.limit ?? 2;
    const admin = createAdminClient();

    const { count: activeCount } = await admin
      .from("advertising_campaigns")
      .select("id", { count: "exact", head: true })
      .eq("owner_user_id", user.id)
      .eq("status", "active");

    // Free users are strictly restricted to 2 active sponsored ads on the server
    if ((activeCount ?? 0) >= activeLimit) {
      throw new AppError(
        "QUOTA_EXCEEDED",
        `Your ${entitlements.effectiveTier.toUpperCase()} plan allows up to ${activeLimit} active sponsored advertisements. Pause an existing campaign or upgrade your membership.`,
        403
      );
    }

    const d = parsed.data;
    const { data: campaign, error } = await admin
      .from("advertising_campaigns")
      .insert({
        owner_user_id: user.id,
        name: d.name.trim(),
        title: d.title.trim(),
        description: d.description.trim(),
        media_url: d.mediaUrl ?? null,
        destination_url: d.destinationUrl.trim(),
        cta_label: d.ctaLabel.trim(),
        target_location: d.targetLocation.trim() || null,
        target_industry: d.targetIndustry.trim() || null,
        budget_gbp_pence: Math.round(d.budgetGbp * 100),
        status: "active",
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ campaign }, 201);
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireUser();
    const { id, status } = (await request.json()) as {
      id?: string;
      status?: "active" | "paused";
    };
    if (!id || (status !== "active" && status !== "paused")) {
      throw new AppError("VALIDATION_ERROR", "Invalid campaign update.", 400);
    }

    const admin = createAdminClient();
    await admin
      .from("advertising_campaigns")
      .update({ status })
      .eq("id", id)
      .eq("owner_user_id", user.id);

    return jsonSuccess({ updated: true });
  } catch (err) {
    return jsonError(err);
  }
}
