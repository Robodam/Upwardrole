import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const emailChangeSchema = z.object({
  newEmail: z.string().email("Please enter a valid email address."),
});

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = emailChangeSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid email address.",
        400
      );
    }

    const nextEmail = parsed.data.newEmail.trim().toLowerCase();
    if (nextEmail === user.email?.toLowerCase()) {
      throw new AppError(
        "VALIDATION_ERROR",
        "New email must be different from your current email.",
        400
      );
    }

    const { error } = await supabase.auth.updateUser({ email: nextEmail });
    if (error) {
      throw new AppError("VALIDATION_ERROR", error.message, 400);
    }

    return jsonSuccess({
      verificationSent: true,
      message:
        "Confirmation links sent. Verify the change from your email inbox to update your account.",
    });
  } catch (err) {
    return jsonError(err);
  }
}
