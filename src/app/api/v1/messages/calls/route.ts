import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "@/lib/notifications/server";
import { getUserEntitlements } from "@/lib/entitlements/service";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const callActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("initiate"),
    conversationId: z.string().uuid(),
    callType: z.enum(["audio", "video"]),
  }),
  z.object({
    action: z.literal("accept"),
    callId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("decline"),
    callId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("end"),
    callId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("consent_recording"),
    callId: z.string().uuid(),
    consent: z.boolean(),
  }),
]);

export async function GET(request: Request) {
  try {
    const { user } = await requireUser();
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    const admin = createAdminClient();

    // Find active or ringing calls involving the current user
    const { data: parts, error } = await admin
      .from("chat_call_participants")
      .select("call_id, status, recording_consent")
      .eq("user_id", user.id);

    if (error?.code === "42P01") {
      return jsonSuccess({ activeCall: null, incomingCall: null, migrationPending: true });
    }

    const callIds = (parts ?? []).map((p) => p.call_id);
    if (callIds.length === 0) {
      return jsonSuccess({ activeCall: null, incomingCall: null });
    }

    let query = admin
      .from("chat_calls")
      .select("*, chat_call_participants(user_id, status, recording_consent)")
      .in("id", callIds)
      .in("status", ["ringing", "active"])
      .order("created_at", { ascending: false })
      .limit(5);

    if (conversationId) {
      query = query.eq("conversation_id", conversationId);
    }

    const { data: calls } = await query;
    const list = calls ?? [];

    const callerIds = Array.from(new Set(list.map((c) => c.caller_user_id)));
    const { data: profs } =
      callerIds.length > 0
        ? await admin.from("profiles").select("id, full_name").in("id", callerIds)
        : { data: [] };
    const nameMap = new Map((profs ?? []).map((p) => [p.id, p.full_name ?? "Member"]));

    const enriched = list.map((c) => ({
      ...c,
      callerName: nameMap.get(c.caller_user_id) ?? "UpwardRole member",
    }));

    const activeCall = enriched.find((c) => c.status === "active" || c.caller_user_id === user.id) ?? null;
    const incomingCall = enriched.find((c) => c.status === "ringing" && c.caller_user_id !== user.id) ?? null;

    return jsonSuccess({ activeCall, incomingCall });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = callActionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid call action.", 400);
    }

    const admin = createAdminClient();
    const d = parsed.data;

    if (d.action === "initiate") {
      const { data: members } = await admin
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", d.conversationId);

      const memberIds = (members ?? []).map((m) => m.user_id);
      if (!memberIds.includes(user.id)) {
        throw new AppError("FORBIDDEN", "Not a member of this conversation.", 403);
      }

      const entitlements = await getUserEntitlements(user.id);
      const maxParticipants = entitlements.features.group_interview_max_participants.limit ?? 2;
      if (memberIds.length > maxParticipants) {
        throw new AppError(
          "QUOTA_EXCEEDED",
          `Your current plan supports calls up to ${maxParticipants} participants.`,
          403
        );
      }

      const otherIds = memberIds.filter((id) => id !== user.id);

      // Check recipient allow_calls_from preference
      if (otherIds.length === 1) {
        const { data: recipient } = await admin
          .from("profiles")
          .select("allow_calls_from")
          .eq("id", otherIds[0])
          .maybeSingle();
        if (recipient?.allow_calls_from === "nobody") {
          throw new AppError(
            "FORBIDDEN",
            "This member has disabled incoming calls.",
            403
          );
        }
      }

      const { data: call, error } = await admin
        .from("chat_calls")
        .insert({
          conversation_id: d.conversationId,
          caller_user_id: user.id,
          call_type: d.callType,
          status: "ringing",
          max_participants: maxParticipants,
          provider: process.env.DAILY_API_KEY ? "daily" : "webrtc",
          recording_enabled: false, // Recording ALWAYS off by default
        })
        .select("*")
        .single();

      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

      await admin.from("chat_call_participants").insert(
        memberIds.map((uid) => ({
          call_id: call.id,
          user_id: uid,
          status: uid === user.id ? "accepted" : "invited",
          joined_at: uid === user.id ? new Date().toISOString() : null,
          recording_consent: false,
        }))
      );

      for (const uid of otherIds) {
        await createNotification({
          userId: uid,
          category: "networking",
          title: `Incoming ${d.callType} call`,
          body: `${user.user_metadata?.full_name || user.email} is calling you on UpwardRole.`,
          href: `/messages?c=${d.conversationId}`,
        });
      }

      return jsonSuccess({ call }, 201);
    }

    if (d.action === "accept") {
      const now = new Date().toISOString();
      await admin
        .from("chat_call_participants")
        .update({ status: "accepted", joined_at: now })
        .eq("call_id", d.callId)
        .eq("user_id", user.id);

      const { data: call } = await admin
        .from("chat_calls")
        .update({ status: "active", started_at: now })
        .eq("id", d.callId)
        .select("*")
        .single();

      return jsonSuccess({ call });
    }

    if (d.action === "decline") {
      const now = new Date().toISOString();
      await admin
        .from("chat_call_participants")
        .update({ status: "declined", left_at: now })
        .eq("call_id", d.callId)
        .eq("user_id", user.id);

      const { data: call } = await admin
        .from("chat_calls")
        .update({ status: "missed", ended_at: now })
        .eq("id", d.callId)
        .select("*")
        .single();

      if (call) {
        await admin.from("messages").insert({
          conversation_id: call.conversation_id,
          sender_user_id: call.caller_user_id,
          message_type: "call_event",
          body: `Missed ${call.call_type} call`,
        });
        await createNotification({
          userId: call.caller_user_id,
          category: "networking",
          title: `Missed ${call.call_type} call`,
          body: "Your call was declined.",
          href: `/messages?c=${call.conversation_id}`,
        });
      }
      return jsonSuccess({ declined: true });
    }

    if (d.action === "end") {
      const { data: existing } = await admin
        .from("chat_calls")
        .select("*")
        .eq("id", d.callId)
        .maybeSingle();
      if (!existing) throw new AppError("NOT_FOUND", "Call not found.", 404);

      const now = Date.now();
      const durationSeconds = existing.started_at
        ? Math.max(0, Math.round((now - new Date(existing.started_at).getTime()) / 1000))
        : 0;
      const finalStatus = existing.status === "ringing" ? "missed" : "ended";

      const { data: call } = await admin
        .from("chat_calls")
        .update({
          status: finalStatus,
          ended_at: new Date(now).toISOString(),
          duration_seconds: durationSeconds,
        })
        .eq("id", d.callId)
        .select("*")
        .single();

      const mins = Math.floor(durationSeconds / 60);
      const secs = durationSeconds % 60;
      const durLabel = durationSeconds > 0 ? ` (${mins}m ${secs}s)` : "";

      await admin.from("messages").insert({
        conversation_id: existing.conversation_id,
        sender_user_id: user.id,
        message_type: "call_event",
        body:
          finalStatus === "missed"
            ? `Missed ${existing.call_type} call`
            : `${existing.call_type === "video" ? "Video" : "Audio"} call ended${durLabel}`,
      });

      return jsonSuccess({ call });
    }

    if (d.action === "consent_recording") {
      await admin
        .from("chat_call_participants")
        .update({ recording_consent: d.consent })
        .eq("call_id", d.callId)
        .eq("user_id", user.id);

      // Recording ONLY enables when EVERY participant has explicitly consented
      const { data: allParts } = await admin
        .from("chat_call_participants")
        .select("recording_consent")
        .eq("call_id", d.callId);
      const allConsented =
        (allParts ?? []).length > 0 &&
        (allParts ?? []).every((p) => Boolean(p.recording_consent));

      await admin
        .from("chat_calls")
        .update({ recording_enabled: allConsented })
        .eq("id", d.callId);

      return jsonSuccess({ recordingEnabled: allConsented, myConsent: d.consent });
    }

    throw new AppError("VALIDATION_ERROR", "Unsupported call action.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
