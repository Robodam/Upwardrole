import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const reqSchema = z.object({
  requestType: z.enum(["access", "export", "correction", "erasure", "withdraw_consent"]),
  details: z.string().max(1000).optional().default(""),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("privacy_requests")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error?.code === "42P01") {
      return jsonSuccess({ requests: [], migrationPending: true });
    }
    return jsonSuccess({ requests: data ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = reqSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please select a valid privacy request type.", 400);
    }

    const admin = createAdminClient();
    const { data, error } = await admin
      .from("privacy_requests")
      .insert({
        user_id: user.id,
        request_type: parsed.data.requestType,
        details: parsed.data.details.trim() || null,
        status: "open",
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ request: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
