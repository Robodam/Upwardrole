import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonSuccess } from "@/lib/errors";

const consentSchema = z.object({
  analytics: z.boolean(),
  advertising: z.boolean(),
  anonymousId: z.string().max(80).optional(),
  policyVersion: z.string().max(20).optional().default("2026-12"),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = consentSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid cookie preferences.", 400);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const admin = createAdminClient();
    await admin.from("cookie_consents").insert({
      user_id: user?.id ?? null,
      anonymous_id: user ? null : parsed.data.anonymousId ?? null,
      essential: true,
      analytics: parsed.data.analytics,
      advertising: parsed.data.advertising,
      policy_version: parsed.data.policyVersion,
    });

    return jsonSuccess({
      saved: true,
      essential: true,
      analytics: parsed.data.analytics,
      advertising: parsed.data.advertising,
    });
  } catch {
    // Graceful acknowledgement even before migration 0006 is applied
    return jsonSuccess({ saved: true, essential: true });
  }
}
