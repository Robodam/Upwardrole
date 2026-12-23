import { requireUser } from "@/lib/auth/require-user";
import { getPaymentCapabilities } from "@/lib/env";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { z } from "zod";

export async function GET() {
  try {
    const { supabase, user } = await requireUser();

    const [subRes, paymentsRes, methodsRes] = await Promise.all([
      supabase.from("subscriptions").select("*").eq("user_id", user.id).single(),
      supabase
        .from("payment_records")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("saved_payment_methods_meta")
        .select("*")
        .eq("user_id", user.id)
        .order("is_default", { ascending: false }),
    ]);

    return jsonSuccess({
      subscription: subRes.data ?? null,
      payments: paymentsRes.data ?? [],
      savedMethods: methodsRes.data ?? [],
      capabilities: getPaymentCapabilities(),
    });
  } catch (err) {
    return jsonError(err);
  }
}

const removeMethodSchema = z.object({
  methodId: z.string().uuid(),
});

export async function DELETE(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json();
    const parsed = removeMethodSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid payment method ID.", 400);
    }

    await supabase
      .from("saved_payment_methods_meta")
      .delete()
      .eq("id", parsed.data.methodId)
      .eq("user_id", user.id);

    return jsonSuccess({ removed: true });
  } catch (err) {
    return jsonError(err);
  }
}
