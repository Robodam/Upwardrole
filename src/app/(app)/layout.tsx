import { redirect } from "next/navigation";
import { AppShell, type ShellUser } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getSecuritySettings, hasValidMfaCookie } from "@/lib/security/mfa";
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

  const [profileRes, subRes, securitySettings, mfaCookieOk, aalRes] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "full_name, email, default_target_region, onboarding_completed, welcome_seen_at, tour_completed_at, tour_dismissed_at, tour_current_step, tour_paused"
        )
        .eq("id", user.id)
        .single(),
      supabase
        .from("subscriptions")
        .select("plan_tier")
        .eq("user_id", user.id)
        .single(),
      getSecuritySettings(user.id),
      hasValidMfaCookie(user.id),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);

  // Enforce MFA verification only when the user voluntarily enabled MFA
  if (
    securitySettings.mfa_enabled &&
    !mfaCookieOk &&
    aalRes.data?.currentLevel !== "aal2"
  ) {
    redirect("/mfa-verify?next=/overview");
  }

  const regionCode = (profileRes.data?.default_target_region ?? "GB") as RegionCode;
  const planTier = (subRes.data?.plan_tier ?? "free") as PlanTier;
  const region = REGION_CONFIGS[regionCode] ?? REGION_CONFIGS.GB;

  const shellUser: ShellUser = {
    fullName: profileRes.data?.full_name || user.user_metadata?.full_name || "",
    email: profileRes.data?.email || user.email || "",
    regionLabel: `${region.code} (${region.docTerm})`,
    planLabel: PLAN_QUOTAS[planTier].label,
    planTier,
  };

  const onboardingState = {
    welcomeSeenAt: (profileRes.data?.welcome_seen_at as string | null) ?? null,
    tourCompletedAt: (profileRes.data?.tour_completed_at as string | null) ?? null,
    tourDismissedAt: (profileRes.data?.tour_dismissed_at as string | null) ?? null,
    tourCurrentStep: Number(profileRes.data?.tour_current_step ?? 0),
    tourPaused: Boolean(profileRes.data?.tour_paused ?? false),
  };

  const showMfaInvite =
    !securitySettings.mfa_enabled &&
    !securitySettings.mfa_invite_dismissed_at &&
    !securitySettings.mfa_invite_completed_at;

  return (
    <AppShell
      user={shellUser}
      onboardingState={onboardingState}
      showMfaInvite={showMfaInvite}
    >
      {children}
    </AppShell>
  );
}
