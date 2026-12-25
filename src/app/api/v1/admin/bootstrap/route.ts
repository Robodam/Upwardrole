import { timingSafeEqual } from "crypto";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  BOOTSTRAP_ELIGIBLE_ADMIN_EMAILS,
  writeAdminAuditLog,
} from "@/lib/admin/require-admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

/**
 * Protected one-time administrator provisioning endpoint.
 * Requires ALL THREE conditions:
 * 1. Valid authenticated user with verified email (`email_confirmed_at` set).
 * 2. Email is in the approved initial admin allowlist (`dammyadeniye@gmail.com` or `damiadeniye@gmail.com`).
 * 3. Request provides the exact server `ADMIN_BOOTSTRAP_SECRET` header (`x-admin-bootstrap-secret`).
 */
export async function POST(request: Request) {
  try {
    const expectedSecret = process.env.ADMIN_BOOTSTRAP_SECRET;
    if (!expectedSecret) {
      throw new AppError(
        "INTERNAL_ERROR",
        "ADMIN_BOOTSTRAP_SECRET is not configured on the server.",
        503
      );
    }

    const providedSecret = request.headers.get("x-admin-bootstrap-secret") ?? "";
    const a = Buffer.from(providedSecret);
    const b = Buffer.from(expectedSecret);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new AppError("FORBIDDEN", "Invalid bootstrap credential.", 403);
    }

    const { user } = await requireUser();
    const email = (user.email ?? "").toLowerCase().trim();
    if (!user.email_confirmed_at || !BOOTSTRAP_ELIGIBLE_ADMIN_EMAILS.has(email)) {
      throw new AppError(
        "FORBIDDEN",
        "Only verified, pre-approved bootstrap email addresses may claim initial admin access.",
        403
      );
    }

    const admin = createAdminClient();
    await admin.from("admin_roles").upsert(
      {
        user_id: user.id,
        role: "super_admin",
        granted_by_user_id: user.id,
        verified_email: email,
      },
      { onConflict: "user_id" }
    );

    await writeAdminAuditLog({
      actorUserId: user.id,
      actionType: "admin_bootstrap_granted",
      targetType: "user",
      targetId: user.id,
      newState: { role: "super_admin", email },
      reversible: false,
    });

    return jsonSuccess({ provisioned: true, role: "super_admin" });
  } catch (err) {
    return jsonError(err);
  }
}
