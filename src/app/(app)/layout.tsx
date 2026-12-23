import { redirect } from "next/navigation";
import { AppShell, type ShellUser } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";
import { REGION_CONFIGS } from "@/lib/regional/regions";
import { PLAN_QUOTAS } from "@/lib/quotas/plans";
import type { PlanTier, RegionCode } from "@/types/domain";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profileRes, subRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, email, default_target_region, onboarding_completed")
      .eq("id", user.id)
      .single(),
    supabase
      .from("subscriptions")
      .select("plan_tier")
      .eq("user_id", user.id)
      .single(),
  ]);

  const regionCode = (profileRes.data?.default_target_region ?? "GB") as RegionCode;
  const planTier = (subRes.data?.plan_tier ?? "free") as PlanTier;
  const region = REGION_CONFIGS[regionCode] ?? REGION_CONFIGS.GB;

  const shellUser: ShellUser = {
    fullName: profileRes.data?.full_name || user.user_metadata?.full_name || "",
    email: profileRes.data?.email || user.email || "",
    regionLabel: `${region.code} (${region.docTerm})`,
    planLabel: PLAN_QUOTAS[planTier].label,
  };

  return <AppShell user={shellUser}>{children}</AppShell>;
}
