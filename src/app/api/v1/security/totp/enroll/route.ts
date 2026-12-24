import QRCode from "qrcode";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

export async function POST() {
  try {
    const { supabase, user } = await requireUser();

    // Clean up any abandoned unverified TOTP enrollments so re-enroll stays crisp
    const { data: existing } = await supabase.auth.mfa.listFactors();
    const unverified = (existing?.all ?? []).filter(
      (f) => f.factor_type === "totp" && f.status !== "verified"
    );
    for (const factor of unverified) {
      await supabase.auth.mfa.unenroll({ factorId: factor.id }).catch(() => null);
    }

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: `UpwardRole (${user.email ?? "account"})`,
    });

    if (error || !data || data.type !== "totp") {
      throw new AppError(
        "INTERNAL_ERROR",
        error?.message ?? "Could not start authenticator enrollment.",
        400
      );
    }

    // Generate crisp PNG Data URL from otpauth URI (never log secret or URI)
    const qrDataUrl = await QRCode.toDataURL(data.totp.uri, {
      width: 220,
      margin: 1,
      color: { dark: "#17251F", light: "#FFFFFF" },
    });

    return jsonSuccess({
      factorId: data.id,
      qrDataUrl,
      manualSecret: data.totp.secret,
      issuer: "UpwardRole",
    });
  } catch (err) {
    return jsonError(err);
  }
}
