import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const resetSchema = z.object({
  confirmationPhrase: z.string(),
  disconnectIntegrations: z.boolean().optional().default(true),
});

const REQUIRED_PHRASE = "DELETE MY PROFILE";

/**
 * Safely deletes ONLY the authenticated user's career-profile content so they can
 * immediately start again or upload a replacement CV.
 * NEVER deletes the user's account, login credentials, billing history, messages,
 * job applications, or interview history.
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = resetSchema.safeParse(raw);
    if (!parsed.success || parsed.data.confirmationPhrase.trim() !== REQUIRED_PHRASE) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Type "${REQUIRED_PHRASE}" exactly to confirm deleting your career profile.`,
        400
      );
    }

    const admin = createAdminClient();
    const deletedDomains: string[] = [];

    const childTables = [
      "experiences",
      "education",
      "skills",
      "certifications",
      "projects",
      "volunteering",
      "languages",
      "imported_projects",
    ];

    for (const table of childTables) {
      const { error } = await admin.from(table).delete().eq("user_id", user.id);
      if (!error) deletedDomains.push(table);
    }

    // Clear career_profiles summary fields without breaking FK row
    const { error: cpErr } = await admin
      .from("career_profiles")
      .update({
        summary: null,
        headline: null,
        phone: null,
        location: null,
        linkedin_url: null,
        portfolio_url: null,
        website_url: null,
      })
      .eq("user_id", user.id);
    if (!cpErr) deletedDomains.push("career_profiles");

    // Clear profile-specific public bio/headline/avatar (keep account name & email intact)
    await admin
      .from("profiles")
      .update({
        headline: null,
        bio: null,
        avatar_url: null,
        profile_visibility: "private",
      })
      .eq("id", user.id);

    if (parsed.data.disconnectIntegrations) {
      await admin.from("github_connections").delete().eq("user_id", user.id);
      await admin.from("linkedin_connections").delete().eq("user_id", user.id);
      deletedDomains.push("oauth_imports");
    }

    // Audit metadata ONLY (never retains deleted profile content)
    await admin.from("admin_audit_logs").insert({
      actor_user_id: user.id,
      action_type: "user_career_profile_reset",
      target_type: "career_profile",
      target_id: user.id,
      new_state: { clearedDomains: deletedDomains, accountPreserved: true },
      reversible: false,
    });

    return jsonSuccess({
      reset: true,
      clearedDomains: deletedDomains,
      message:
        "Your career profile has been cleared. Your account, billing, applications, and messages remain intact — you can start fresh right now.",
    });
  } catch (err) {
    return jsonError(err);
  }
}
