import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError } from "@/lib/errors";
import { getAiClient, getModelForTier } from "@/lib/ai/client";
import { assertFeatureAccess, recordFeatureUsage } from "@/lib/entitlements/service";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();
const messageBodySchema = z.object({
  content: z.string().min(1).max(4000),
  contextScope: z
    .enum([
      "global",
      "career_profile",
      "job_match",
      "resume_studio",
      "interview_coach",
    ])
    .optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: conversationId } = await context.params;
    if (!uuidSchema.safeParse(conversationId).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid conversation ID.", 400);
    }

    const { supabase, user } = await requireUser();
    await assertFeatureAccess(user.id, "ai_assistant_messages");
    const raw = await request.json();
    const parsed = messageBodySchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Please enter a message.", 400);
    }

    const { data: conv } = await supabase
      .from("assistant_conversations")
      .select("*")
      .eq("id", conversationId)
      .eq("user_id", user.id)
      .single();

    if (!conv) throw new AppError("NOT_FOUND", "Conversation not found.", 404);

    // Save user message immediately before streaming
    await supabase.from("assistant_messages").insert({
      user_id: user.id,
      conversation_id: conversationId,
      role: "user",
      content: parsed.data.content.trim(),
    });

    // Assemble lightweight trimmed context
    const [profileRes, careerRes, expRes, skillRes, historyRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("default_target_region, industry, experience_level")
        .eq("id", user.id)
        .single(),
      supabase
        .from("career_profiles")
        .select("headline, professional_summary")
        .eq("user_id", user.id)
        .single(),
      supabase
        .from("experiences")
        .select("job_title, employer")
        .eq("user_id", user.id)
        .neq("review_status", "rejected")
        .limit(6),
      supabase
        .from("skills")
        .select("name")
        .eq("user_id", user.id)
        .neq("review_status", "rejected")
        .limit(20),
      supabase
        .from("assistant_messages")
        .select("role, content")
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    const history = (historyRes.data ?? []).reverse();
    const activeScope = parsed.data.contextScope ?? conv.context_scope;

    const systemPrompt = `You are UpwardRole AI Coach, a calm, practical, encouraging career advisor.
Current screen context: ${activeScope}.
Candidate snapshot (use strictly as context, never fabricate facts):
- Default region: ${profileRes.data?.default_target_region ?? "GB"}
- Industry: ${profileRes.data?.industry ?? "Unspecified"}
- Level: ${profileRes.data?.experience_level ?? "Unspecified"}
- Headline: ${careerRes.data?.headline ?? "Not yet set"}
- Recent roles: ${(expRes.data ?? []).map((e) => `${e.job_title} at ${e.employer}`).join("; ") || "None saved yet"}
- Skills: ${(skillRes.data ?? []).map((s) => s.name).join(", ") || "None saved yet"}

Guidelines:
- Give concise, specific, actionable advice.
- Never invent employers, qualifications, metrics, or dates.
- When suggesting CV edits, present them clearly as suggestions for the user to approve.
- Never promise a guaranteed ATS pass or job offer.`;

    const { client } = getAiClient();
    const model = getModelForTier("fast");

    const stream = await client.chat.completions.create({
      model,
      stream: true,
      temperature: 0.4,
      messages: [
        { role: "system", content: systemPrompt },
        ...history
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          })),
      ],
    });

    const encoder = new TextEncoder();
    let fullReply = "";

    const readable = new ReadableStream({
      async start(controller) {
        try {
          for await (const chunk of stream) {
            const delta = chunk.choices[0]?.delta?.content ?? "";
            if (delta) {
              fullReply += delta;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`)
              );
            }
          }

          if (fullReply.trim()) {
            await supabase.from("assistant_messages").insert({
              user_id: user.id,
              conversation_id: conversationId,
              role: "assistant",
              content: fullReply.trim(),
            });

            const nextTitle =
              conv.title === "New conversation"
                ? parsed.data.content.trim().slice(0, 60)
                : conv.title;

            await supabase
              .from("assistant_conversations")
              .update({
                title: nextTitle,
                last_message_at: new Date().toISOString(),
              })
              .eq("id", conversationId)
              .eq("user_id", user.id);

            await recordFeatureUsage(user.id, "ai_assistant_messages");
          }

          controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        } catch (err) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ error: "Stream interrupted. Please retry." })}\n\n`
            )
          );
          console.error("[AI Coach Stream Error]", err);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return jsonError(err);
  }
}
