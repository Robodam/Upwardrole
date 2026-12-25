import { z } from "zod";
import { randomBytes } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const ticketSchema = z.object({
  email: z.string().email(),
  category: z.string().min(2).max(60),
  subject: z.string().min(3).max(160),
  message: z.string().min(10).max(4000),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = ticketSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please complete all support ticket fields.", 400);
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const ref = `UR-${randomBytes(3).toString("hex").toUpperCase()}`;
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("support_tickets")
      .insert({
        reference_code: ref,
        user_id: user?.id ?? null,
        email: parsed.data.email.trim().toLowerCase(),
        category: parsed.data.category,
        subject: parsed.data.subject.trim(),
        message: parsed.data.message.trim(),
        status: "open",
      })
      .select("id, reference_code, status, created_at")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ ticket: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
