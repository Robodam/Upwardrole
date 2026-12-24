import { requireUser } from "@/lib/auth/require-user";
import { jsonError, jsonSuccess } from "@/lib/errors";
import { getUserEntitlements } from "@/lib/entitlements/service";

export async function GET() {
  try {
    const { user } = await requireUser();
    const snapshot = await getUserEntitlements(user.id);
    return jsonSuccess(snapshot);
  } catch (err) {
    return jsonError(err);
  }
}
