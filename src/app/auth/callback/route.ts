import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  clearSessionCookiesOnResponse,
  createServerSession,
  isMfaEnabledForUser,
} from "@/lib/auth/session";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/overview";

  // Prevent open redirects by allowing only relative app paths.
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/overview";

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const [{ data: aal }, { data: factorsData }] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);
      const hasVerifiedTotp = (factorsData?.totp ?? []).some(
        (f) => f.status === "verified"
      );
      const mfaEnabled = await isMfaEnabledForUser(data.user.id, hasVerifiedTotp);

      // If MFA is enabled, block dashboard access and redirect to MFA verification first.
      if (mfaEnabled && aal?.currentLevel !== "aal2") {
        const mfaRedirect = NextResponse.redirect(
          `${origin}/mfa-verify?next=${encodeURIComponent(safeNext)}`
        );
        clearSessionCookiesOnResponse(mfaRedirect);
        return mfaRedirect;
      }

      // Otherwise issue the secure HttpOnly 10-minute server-managed session cookie.
      const successRedirect = NextResponse.redirect(`${origin}${safeNext}`);
      await createServerSession({
        userId: data.user.id,
        mfaVerified: true,
        request,
        response: successRedirect,
      });
      return successRedirect;
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
