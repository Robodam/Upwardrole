import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError } from "@/lib/errors";
import {
  clearSessionCookiesOnResponse,
  isMfaEnabledForUser,
  touchServerSession,
  validateCurrentServerSession,
} from "@/lib/auth/session";
import { setMfaVerifiedCookie } from "@/lib/security/mfa";
import { SESSION_TIMEOUT_SECONDS } from "@/lib/auth/session-crypto";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const res = NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Your session expired due to inactivity. Please sign in again.",
            retryable: false,
          },
        },
        { status: 401 }
      );
      clearSessionCookiesOnResponse(res);
      return res;
    }

    const { data: factorsData } = await supabase.auth.mfa.listFactors();
    const hasVerifiedTotp = (factorsData?.totp ?? []).some(
      (f) => f.status === "verified"
    );

    const check = await validateCurrentServerSession(user.id, {
      requireMfa: true,
      hasVerifiedTotpFactor: hasVerifiedTotp,
    });

    if (!check.valid) {
      if (check.reason === "table_missing") {
        return NextResponse.json({
          data: {
            extended: true,
            expiresAt: new Date(Date.now() + SESSION_TIMEOUT_SECONDS * 1000).toISOString(),
            timeoutSeconds: SESSION_TIMEOUT_SECONDS,
          },
        });
      }

      if (check.reason === "mfa_required") {
        return NextResponse.json(
          {
            error: {
              code: "FORBIDDEN",
              message: "MFA verification required.",
              retryable: false,
            },
          },
          { status: 403 }
        );
      }

      const res = NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Your session expired due to inactivity. Please sign in again.",
            retryable: false,
          },
        },
        { status: 401 }
      );
      clearSessionCookiesOnResponse(res);
      return res;
    }

    const mfaEnabled = await isMfaEnabledForUser(user.id, hasVerifiedTotp);
    const updated = await touchServerSession({
      sessionId: check.session.id,
      rawToken: check.rawToken,
      markMfaVerified: mfaEnabled,
    });
    if (mfaEnabled) {
      // Keep the signed MFA verification cookie aligned with the active 10-min window
      await setMfaVerifiedCookie(user.id, "totp");
    }

    return NextResponse.json({
      data: {
        extended: true,
        expiresAt: updated.expiresAt,
        lastActivityAt: updated.lastActivityAt,
        timeoutSeconds: SESSION_TIMEOUT_SECONDS,
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
