import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const statusSchema = z.object({
  availabilityStatus: z.enum(["active", "busy", "out_of_office", "offline"]).optional(),
  showPresence: z.boolean().optional(),
  heartbeat: z.boolean().optional(),
});

export async function GET() {
  try {
    const { user } = await requireUser();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("profiles")
      .select("availability_status, availability_until, last_seen_at, show_presence")
      .eq("id", user.id)
      .maybeSingle();

    if (error?.code === "42703") {
      return jsonSuccess({
        availabilityStatus: "active",
        showPresence: true,
        migrationPending: true,
      });
    }

    return jsonSuccess({
      availabilityStatus: data?.availability_status ?? "active",
      availabilityUntil: data?.availability_until ?? null,
      lastSeenAt: data?.last_seen_at ?? null,
      showPresence: data?.show_presence ?? true,
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = statusSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid availability status.", 400);
    }

    const admin = createAdminClient();
    const update: Record<string, unknown> = { last_seen_at: new Date().toISOString() };
    if (parsed.data.availabilityStatus !== undefined) {
      update.availability_status = parsed.data.availabilityStatus;
    }
    if (parsed.data.showPresence !== undefined) {
      update.show_presence = parsed.data.showPresence;
    }

    const { error } = await admin.from("profiles").update(update).eq("id", user.id);
    if (error?.code === "42703") {
      return jsonSuccess({
        availabilityStatus: parsed.data.availabilityStatus ?? "active",
        migrationPending: true,
      });
    }
    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

    return jsonSuccess({
      availabilityStatus: parsed.data.availabilityStatus ?? undefined,
      showPresence: parsed.data.showPresence ?? undefined,
      updated: true,
    });
  } catch (err) {
    return jsonError(err);
  }
}
