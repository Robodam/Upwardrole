import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const createConvSchema = z.object({
  title: z.string().min(1).max(120).optional().default("New conversation"),
  contextScope: z
    .enum([
      "global",
      "career_profile",
      "job_match",
      "resume_studio",
      "interview_coach",
    ])
    .optional()
    .default("global"),
  applicationId: z.string().uuid().nullable().optional(),
  resumeId: z.string().uuid().nullable().optional(),
  interviewSessionId: z.string().uuid().nullable().optional(),
});

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("assistant_conversations")
      .select("id, title, context_scope, application_id, resume_id, last_message_at")
      .eq("user_id", user.id)
      .order("last_message_at", { ascending: false })
      .limit(20);

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ conversations: data ?? [] });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await requireUser();
    const raw = await request.json().catch(() => ({}));
    const parsed = createConvSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid conversation fields.", 400);
    }

    const { data, error } = await supabase
      .from("assistant_conversations")
      .insert({
        user_id: user.id,
        title: parsed.data.title,
        context_scope: parsed.data.contextScope,
        application_id: parsed.data.applicationId ?? null,
        resume_id: parsed.data.resumeId ?? null,
        interview_session_id: parsed.data.interviewSessionId ?? null,
        last_message_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
    return jsonSuccess({ conversation: data }, 201);
  } catch (err) {
    return jsonError(err);
  }
}
