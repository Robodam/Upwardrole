import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUserEntitlements } from "@/lib/entitlements/service";
import { jsonError, jsonSuccess } from "@/lib/errors";

export async function GET() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const entitlements = await getUserEntitlements(user.id);
    const limit = entitlements.features.profile_viewers_limit.limit; // Free: 4, Pro: 25, Premium: null

    const { data: views, error } = await admin
      .from("profile_views")
      .select("id, viewer_user_id, is_anonymous, source, viewed_at")
      .eq("profile_user_id", user.id)
      .order("viewed_at", { ascending: false })
      .limit(100);

    if (error?.code === "42P01") {
      return jsonSuccess({
        totalViews: 0,
        weeklyViews: 0,
        distinctViewerCount: 0,
        visibleLimit: limit,
        restrictedCount: 0,
        viewers: [],
      });
    }

    const allViews = views ?? [];
    const weekAgo = Date.now() - 7 * 86_400_000;
    const weeklyViews = allViews.filter(
      (v) => new Date(v.viewed_at).getTime() >= weekAgo
    ).length;

    const distinctMap = new Map<string, typeof allViews[number]>();
    for (const v of allViews) {
      if (v.is_anonymous || !v.viewer_user_id) continue;
      if (!distinctMap.has(v.viewer_user_id)) {
        distinctMap.set(v.viewer_user_id, v);
      }
    }

    const distinctIds = Array.from(distinctMap.keys());
    const visibleIds = limit === null ? distinctIds : distinctIds.slice(0, limit);
    const restrictedCount = Math.max(0, distinctIds.length - visibleIds.length);

    let viewers: Array<{
      id: string;
      fullName: string;
      headline: string;
      viewedAt: string;
    }> = [];

    if (visibleIds.length > 0) {
      const { data: profiles } = await admin
        .from("profiles")
        .select("id, full_name, headline")
        .in("id", visibleIds);
      const profMap = new Map((profiles ?? []).map((p) => [p.id, p]));
      viewers = visibleIds.map((vid) => ({
        id: vid,
        fullName: profMap.get(vid)?.full_name ?? "UpwardRole member",
        headline: profMap.get(vid)?.headline ?? "Member",
        viewedAt: distinctMap.get(vid)!.viewed_at,
      }));
    }

    return jsonSuccess({
      totalViews: allViews.length,
      weeklyViews,
      distinctViewerCount: distinctIds.length,
      visibleLimit: limit,
      restrictedCount,
      viewers,
    });
  } catch (err) {
    return jsonError(err);
  }
}
