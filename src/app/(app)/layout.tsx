import { redirect } from "next/navigation";
import { AppShell, type ShellUser } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/server";
import {
  isMfaEnabledForUser,
  validateCurrentServerSession,
} from "@/lib/auth/session";
import { getSecuritySettings, hasValidMfaCookie } from "@/lib/security/mfa";
import { getAdminRoleForUser } from "@/lib/admin/require-admin";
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

  const [initialProfileRes, subRes, securitySettings, mfaCookieOk, aalRes, factorsRes, adminRole] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "full_name, email, avatar_url, default_target_region, onboarding_completed, welcome_seen_at, tour_completed_at, tour_dismissed_at, tour_current_step, tour_paused, account_status, status_reason"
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
      supabase.auth.mfa.listFactors(),
      getAdminRoleForUser(user.id),
    ]);

  // Graceful fallback before migration 0008 adds account_status / status_reason
  const profileRes =
    initialProfileRes.error?.code === "42703"
      ? await supabase
          .from("profiles")
          .select(
            "full_name, email, avatar_url, default_target_region, onboarding_completed, welcome_seen_at, tour_completed_at, tour_dismissed_at, tour_current_step, tour_paused"
          )
          .eq("id", user.id)
          .single()
      : initialProfileRes;

  const hasVerifiedTotp = (factorsRes.data?.totp ?? []).some(
    (f) => f.status === "verified"
  );
  const mfaEnabled =
    securitySettings.mfa_enabled ||
    (await isMfaEnabledForUser(user.id, hasVerifiedTotp));

  // Enforce MFA verification server-side before ANY dashboard page renders
  if (mfaEnabled && !mfaCookieOk && aalRes.data?.currentLevel !== "aal2") {
    redirect("/mfa-verify?next=/overview");
  }

  // Enforce server-managed 10-minute inactivity session
  const sessionCheck = await validateCurrentServerSession(user.id, {
    requireMfa: true,
    hasVerifiedTotpFactor: hasVerifiedTotp,
  });
  if (!sessionCheck.valid && sessionCheck.reason !== "table_missing") {
    if (sessionCheck.reason === "mfa_required") {
      redirect("/mfa-verify?next=/overview");
    }
    redirect("/login?reason=session_expired");
  }

  // Enforce account moderation status server-side (suspended / blocked / banned)
  const accountStatus = (profileRes.data as Record<string, unknown> | null)?.account_status as
    | string
    | undefined;
  const statusReason = (profileRes.data as Record<string, unknown> | null)?.status_reason as
    | string
    | undefined;
  if (
    accountStatus &&
    accountStatus !== "active" &&
    !adminRole
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ur-canvas p-6">
        <div className="w-full max-w-md space-y-3 rounded-2xl border border-ur-rose/40 bg-ur-surface p-6 text-center shadow-sm">
          <h1 className="font-display text-xl font-bold text-ur-ink">
            Account {accountStatus}
          </h1>
          <p className="text-sm text-ur-slate">
            {statusReason ||
              "Your account access has been restricted by platform moderation. Contact support if you believe this is a mistake."}
          </p>
        </div>
      </div>
    );
  }

  const regionCode = (profileRes.data?.default_target_region ?? "GB") as RegionCode;
  const planTier = (subRes.data?.plan_tier ?? "free") as PlanTier;
  const region = REGION_CONFIGS[regionCode] ?? REGION_CONFIGS.GB;

  const shellUser: ShellUser = {
    fullName: profileRes.data?.full_name || user.user_metadata?.full_name || "",
    email: profileRes.data?.email || user.email || "",
    avatarUrl: (profileRes.data?.avatar_url as string | null) ?? null,
    regionLabel: `${region.code} (${region.docTerm})`,
    planLabel: PLAN_QUOTAS[planTier].label,
    planTier,
    isAdmin: Boolean(adminRole),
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
