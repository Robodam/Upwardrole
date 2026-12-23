import { jsonSuccess } from "@/lib/errors";
import { getActiveAiProvider, isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  const aiProvider = getActiveAiProvider();
  return jsonSuccess({
    status: "ok",
    service: "upwardrole",
    supabaseConfigured: isSupabaseConfigured(),
    aiConfigured: Boolean(aiProvider),
    aiProvider,
    timestamp: new Date().toISOString(),
  });
}
