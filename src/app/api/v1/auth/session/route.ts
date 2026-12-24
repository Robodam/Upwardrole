import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError, jsonSuccess } from "@/lib/errors";
import {
  clearSessionCookiesOnResponse,
  createServerSession,
  isMfaEnabledForUser,
  revokeCurrentServerSession,
  validateCurrentServerSession,
} from "@/lib/auth/session";
import { hasValidMfaCookie } from "@/lib/security/mfa";
import { SESSION_TIMEOUT_SECONDS } from "@/lib/auth/session-crypto";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return jsonSuccess({ authenticated: false, mfaRequired: false });
    }

    const [{ data: aal }, { data: factorsData }] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);
    const hasVerifiedTotp = (factorsData?.totp ?? []).some(
      (f) => f.status === "verified"
    );
    const mfaEnabled = await isMfaEnabledForUser(user.id, hasVerifiedTotp);
    const mfaCookieOk = mfaEnabled ? await hasValidMfaCookie(user.id) : false;
    const mfaSatisfied = !mfaEnabled || mfaCookieOk || aal?.currentLevel === "aal2";

    if (!mfaSatisfied) {
      return jsonSuccess({
        authenticated: false,
        mfaRequired: true,
      });
    }

    const check = await validateCurrentServerSession(user.id, {
      requireMfa: true,
      hasVerifiedTotpFactor: hasVerifiedTotp,
    });

    if (!check.valid) {
      return jsonSuccess({
        authenticated: false,
        mfaRequired: check.reason === "mfa_required",
        reason: check.reason,
      });
    }

    const remainingSeconds = Math.max(
      0,
      Math.floor((new Date(check.session.expires_at).getTime() - Date.now()) / 1000)
    );

    return jsonSuccess({
      authenticated: true,
      mfaRequired: false,
      expiresAt: check.session.expires_at,
      lastActivityAt: check.session.last_activity_at,
      remainingSeconds,
      timeoutSeconds: SESSION_TIMEOUT_SECONDS,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Please sign in first.",
            retryable: false,
          },
        },
        { status: 401 }
      );
    }

    const [{ data: aal }, { data: factorsData }] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);
    const hasVerifiedTotp = (factorsData?.totp ?? []).some(
      (f) => f.status === "verified"
    );
    const mfaEnabled = await isMfaEnabledForUser(user.id, hasVerifiedTotp);
    const alreadyAal2 = aal?.currentLevel === "aal2";

    // On every fresh login, ALWAYS require MFA verification if any MFA method is
    // enabled on the account — never trust a leftover `ur_mfa_ok` cookie.
    if (mfaEnabled && !alreadyAal2) {
      const res = NextResponse.json({
        data: { authenticated: false, mfaRequired: true },
      });
      await revokeCurrentServerSession(res);
      clearSessionCookiesOnResponse(res);
      return res;
    }

    const created = await createServerSession({
      userId: user.id,
      mfaVerified: true,
      request,
    });

    return NextResponse.json({
      data: {
        authenticated: true,
        mfaRequired: false,
        expiresAt: created.expiresAt,
        timeoutSeconds: SESSION_TIMEOUT_SECONDS,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
