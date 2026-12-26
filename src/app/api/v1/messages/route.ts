import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "@/lib/notifications/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const postSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start_conversation"),
    memberUserIds: z.array(z.string().uuid()).min(1).max(20),
    isGroup: z.boolean().optional().default(false),
    title: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal("send_message"),
    conversationId: z.string().uuid(),
    body: z.string().max(4000).optional().default(""),
    replyToId: z.string().uuid().nullable().optional(),
    attachmentUrl: z.string().url().max(600).nullable().optional(),
    attachmentType: z.enum(["image", "video", "document"]).nullable().optional(),
    attachmentName: z.string().max(200).nullable().optional(),
    stickerId: z.string().max(60).nullable().optional(),
    messageType: z.enum(["text", "sticker", "call_event"]).optional().default("text"),
    mediaSource: z.enum(["upload", "giphy", "tenor", "external"]).optional().default("upload"),
    isGif: z.boolean().optional().default(false),
    mediaAlt: z.string().max(200).nullable().optional(),
  }),
  z.object({
    action: z.literal("edit_message"),
    messageId: z.string().uuid(),
    body: z.string().min(1).max(4000),
  }),
  z.object({
    action: z.literal("delete_message"),
    messageId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("react"),
    messageId: z.string().uuid(),
    emoji: z.string().min(1).max(12),
  }),
  z.object({
    action: z.literal("archive_conversation"),
    conversationId: z.string().uuid(),
    archived: z.boolean(),
  }),
  z.object({
    action: z.literal("mark_unread"),
    conversationId: z.string().uuid(),
  }),
]);

export async function GET(request: Request) {
  try {
    const { user } = await requireUser();
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get("conversationId");
    const admin = createAdminClient();

    let memberships: Array<{
      conversation_id: string;
      is_archived: boolean;
      is_request: boolean;
      last_read_at: string | null;
      marked_unread_at?: string | null;
    }> = [];
    const memRes = await admin
      .from("conversation_members")
      .select("conversation_id, is_archived, is_request, last_read_at, marked_unread_at")
      .eq("user_id", user.id);

    if (memRes.error?.code === "42P01") {
      return jsonSuccess({ conversations: [], messages: [], migrationPending: true });
    }
    if (memRes.error?.code === "42703") {
      const fb = await admin
        .from("conversation_members")
        .select("conversation_id, is_archived, is_request, last_read_at")
        .eq("user_id", user.id);
      memberships = (fb.data ?? []) as typeof memberships;
    } else {
      memberships = (memRes.data ?? []) as typeof memberships;
    }

    const convIds = memberships.map((m) => m.conversation_id);
    if (convIds.length === 0) {
      return jsonSuccess({ conversations: [], messages: [], currentUserId: user.id });
    }

    const [convsRes, allMembersRes, recentMsgsRes] = await Promise.all([
      admin
        .from("conversations")
        .select("*")
        .in("id", convIds)
        .order("last_message_at", { ascending: false }),
      admin
        .from("conversation_members")
        .select("conversation_id, user_id")
        .in("conversation_id", convIds),
      admin
        .from("messages")
        .select("id, conversation_id, sender_user_id, created_at")
        .in("conversation_id", convIds)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(300),
    ]);

    const otherUserIds = Array.from(
      new Set((allMembersRes.data ?? []).map((m) => m.user_id).filter((id) => id !== user.id))
    );
    let profs: Array<{
      id: string;
      full_name: string | null;
      headline: string | null;
      availability_status?: string | null;
      last_seen_at?: string | null;
      show_presence?: boolean | null;
    }> = [];
    if (otherUserIds.length > 0) {
      const pRes = await admin
        .from("profiles")
        .select("id, full_name, headline, availability_status, last_seen_at, show_presence")
        .in("id", otherUserIds);
      if (pRes.error?.code === "42703") {
        const fb = await admin
          .from("profiles")
          .select("id, full_name, headline")
          .in("id", otherUserIds);
        profs = fb.data ?? [];
      } else {
        profs = pRes.data ?? [];
      }
    }
    const profMap = new Map(profs.map((p) => [p.id, p]));
    const memMap = new Map(memberships.map((m) => [m.conversation_id, m]));

    const computePresence = (p?: (typeof profs)[number]): string => {
      if (!p || p.show_presence === false) return "Hidden";
      if (p.availability_status === "offline") return "Offline";
      if (p.availability_status === "busy") return "Busy";
      if (p.availability_status === "out_of_office") return "Working out of office";
      if (p.last_seen_at && Date.now() - new Date(p.last_seen_at).getTime() <= 5 * 60 * 1000) {
        return "Online";
      }
      return "Offline";
    };

    const conversations = (convsRes.data ?? []).map((c) => {
      const members = (allMembersRes.data ?? [])
        .filter((m) => m.conversation_id === c.id && m.user_id !== user.id)
        .map((m) => {
          const p = profMap.get(m.user_id);
          return p
            ? { ...p, presenceLabel: computePresence(p) }
            : { id: m.user_id, full_name: "Member", headline: "", presenceLabel: "Hidden" };
        });
      const meta = memMap.get(c.id);
      const lastReadMs = meta?.last_read_at ? new Date(meta.last_read_at).getTime() : 0;
      const unreadCount = (recentMsgsRes.data ?? []).filter(
        (m) =>
          m.conversation_id === c.id &&
          m.sender_user_id !== user.id &&
          new Date(m.created_at).getTime() > lastReadMs
      ).length;
      const manuallyUnread = Boolean(meta?.marked_unread_at);
      return {
        ...c,
        displayTitle: c.title || members.map((m) => m.full_name).join(", ") || "Conversation",
        presenceLabel: members.length === 1 ? members[0]?.presenceLabel ?? "Hidden" : undefined,
        members,
        isArchived: Boolean(meta?.is_archived),
        isRequest: Boolean(meta?.is_request),
        lastReadAt: meta?.last_read_at ?? null,
        unreadCount: manuallyUnread ? Math.max(1, unreadCount) : unreadCount,
        unread: manuallyUnread || unreadCount > 0,
      };
    });

    let messages: unknown[] = [];
    if (conversationId && convIds.includes(conversationId)) {
      const { data: msgRows } = await admin
        .from("messages")
        .select("*, message_reactions(user_id, emoji)")
        .eq("conversation_id", conversationId)
        .is("deleted_at", null)
        .order("created_at", { ascending: true })
        .limit(120);
      messages = msgRows ?? [];

      await admin
        .from("conversation_members")
        .update({ last_read_at: new Date().toISOString(), marked_unread_at: null })
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id);
    }

    return jsonSuccess({ conversations, messages, currentUserId: user.id });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = postSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid messaging action.", 400);
    }

    const admin = createAdminClient();
    const d = parsed.data;

    if (d.action === "start_conversation") {
      const members = Array.from(new Set([user.id, ...d.memberUserIds]));
      const { data: conv, error } = await admin
        .from("conversations")
        .insert({
          is_group: d.isGroup || members.length > 2,
          title: d.title?.trim() || null,
          created_by_user_id: user.id,
        })
        .select("*")
        .single();
      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

      await admin.from("conversation_members").insert(
        members.map((uid) => ({
          conversation_id: conv.id,
          user_id: uid,
          role: uid === user.id ? "owner" : "member",
        }))
      );
      return jsonSuccess({ conversation: conv }, 201);
    }

    if (d.action === "send_message") {
      const { data: membership } = await admin
        .from("conversation_members")
        .select("conversation_id")
        .eq("conversation_id", d.conversationId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!membership) throw new AppError("FORBIDDEN", "Not a member of this conversation.", 403);

      const cleanBody = d.body.trim();
      if (!cleanBody && !d.attachmentUrl && !d.stickerId) {
        throw new AppError("VALIDATION_ERROR", "Enter a message, sticker, or attach a file.", 400);
      }

      const payload: Record<string, unknown> = {
        conversation_id: d.conversationId,
        sender_user_id: user.id,
        reply_to_id: d.replyToId ?? null,
        body:
          cleanBody ||
          (d.stickerId
            ? `Sent a sticker`
            : d.attachmentName
              ? `Sent ${d.attachmentType ?? "file"}: ${d.attachmentName}`
              : "Sent an attachment"),
        attachment_url: d.attachmentUrl ?? null,
        attachment_type: d.attachmentType ?? null,
        attachment_name: d.attachmentName ?? null,
      };
      if (d.stickerId) payload.sticker_id = d.stickerId;
      if (d.messageType && d.messageType !== "text") payload.message_type = d.messageType;
      if (d.isGif) {
        payload.is_gif = true;
        payload.media_source = d.mediaSource;
        payload.media_alt = d.mediaAlt ?? null;
      }

      const { data: msg, error } = await admin
        .from("messages")
        .insert(payload)
        .select("*")
        .single();
      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

      await admin
        .from("conversations")
        .update({ last_message_at: new Date().toISOString() })
        .eq("id", d.conversationId);

      // Notify other members
      const { data: others } = await admin
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", d.conversationId)
        .neq("user_id", user.id);

      for (const o of others ?? []) {
        await createNotification({
          userId: o.user_id,
          category: "networking",
          title: "New message",
          body: d.body.trim().slice(0, 120),
          href: `/messages?c=${d.conversationId}`,
        });
      }

      return jsonSuccess({ message: msg }, 201);
    }

    if (d.action === "edit_message") {
      const { data: existing } = await admin
        .from("messages")
        .select("*")
        .eq("id", d.messageId)
        .eq("sender_user_id", user.id)
        .is("deleted_at", null)
        .maybeSingle();

      if (!existing) throw new AppError("NOT_FOUND", "Message not found.", 404);

      const ageMs = Date.now() - new Date(existing.created_at).getTime();
      if (ageMs > MESSAGE_EDIT_WINDOW_MS) {
        throw new AppError(
          "FORBIDDEN",
          "Messages can only be edited within 15 minutes of sending.",
          403
        );
      }

      const history = Array.isArray(existing.edit_history) ? existing.edit_history : [];
      const { data: updated, error } = await admin
        .from("messages")
        .update({
          body: d.body.trim(),
          edited_at: new Date().toISOString(),
          edit_history: [
            ...history,
            { previousBody: existing.body, editedAt: new Date().toISOString() },
          ],
        })
        .eq("id", d.messageId)
        .select("*")
        .single();

      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
      return jsonSuccess({ message: updated });
    }

    if (d.action === "delete_message") {
      await admin
        .from("messages")
        .update({ deleted_at: new Date().toISOString(), body: "" })
        .eq("id", d.messageId)
        .eq("sender_user_id", user.id);
      return jsonSuccess({ deleted: true });
    }

    if (d.action === "react") {
      await admin
        .from("message_reactions")
        .upsert(
          { message_id: d.messageId, user_id: user.id, emoji: d.emoji },
          { onConflict: "message_id,user_id,emoji" }
        );
      return jsonSuccess({ reacted: true });
    }

    if (d.action === "archive_conversation") {
      await admin
        .from("conversation_members")
        .update({ is_archived: d.archived })
        .eq("conversation_id", d.conversationId)
        .eq("user_id", user.id);
      return jsonSuccess({ archived: d.archived });
    }

    if (d.action === "mark_unread") {
      await admin
        .from("conversation_members")
        .update({ marked_unread_at: new Date().toISOString() })
        .eq("conversation_id", d.conversationId)
        .eq("user_id", user.id);
      return jsonSuccess({ markedUnread: true });
    }

    throw new AppError("VALIDATION_ERROR", "Unsupported action.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
