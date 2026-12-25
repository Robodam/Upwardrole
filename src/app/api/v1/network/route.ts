import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "@/lib/notifications/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const actionSchema = z.object({
  action: z.enum([
    "send_request",
    "accept_request",
    "ignore_request",
    "withdraw_request",
    "remove_connection",
    "follow",
    "unfollow",
    "block",
  ]),
  targetUserId: z.string().uuid().optional(),
  requestId: z.string().uuid().optional(),
  note: z.string().max(300).optional(),
});

export async function GET(request: Request) {
  try {
    const { user } = await requireUser();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") ?? "").trim().replace(/[%_,]/g, "");
    const admin = createAdminClient();

    const [connRes, pendingInRes, pendingOutRes, followersRes, followingRes, blockedRes] =
      await Promise.all([
        admin
          .from("user_connections")
          .select("*")
          .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`),
        admin
          .from("connection_requests")
          .select("*")
          .eq("receiver_user_id", user.id)
          .eq("status", "pending"),
        admin
          .from("connection_requests")
          .select("*")
          .eq("sender_user_id", user.id)
          .eq("status", "pending"),
        admin
          .from("followers")
          .select("follower_user_id")
          .eq("following_user_id", user.id),
        admin
          .from("followers")
          .select("following_user_id")
          .eq("follower_user_id", user.id),
        admin
          .from("blocked_users")
          .select("blocked_user_id")
          .eq("blocker_user_id", user.id),
      ]);

    const connectedIds = (connRes.data ?? []).map((c) =>
      c.user_a_id === user.id ? c.user_b_id : c.user_a_id
    );
    const blockedSet = new Set((blockedRes.data ?? []).map((b) => b.blocked_user_id));

    let peopleQuery = admin
      .from("profiles")
      .select("id, full_name, headline, industry, default_target_region, avatar_url")
      .neq("id", user.id)
      .eq("profile_visibility", "public")
      .limit(30);

    if (q) {
      peopleQuery = peopleQuery.or(
        `full_name.ilike.%${q}%,headline.ilike.%${q}%,industry.ilike.%${q}%`
      );
    }

    const { data: people } = await peopleQuery;
    const directory = (people ?? []).filter((p) => !blockedSet.has(p.id));
    const profileMap = new Map(directory.map((p) => [p.id, p]));

    const missingIds = Array.from(
      new Set([
        ...connectedIds,
        ...(pendingInRes.data ?? []).map((r) => r.sender_user_id),
        ...(pendingOutRes.data ?? []).map((r) => r.receiver_user_id),
      ])
    ).filter((id) => !profileMap.has(id));

    if (missingIds.length > 0) {
      const { data: extras } = await admin
        .from("profiles")
        .select("id, full_name, headline, industry, default_target_region, avatar_url")
        .in("id", missingIds);
      for (const e of extras ?? []) profileMap.set(e.id, e);
    }

    return jsonSuccess({
      connections: connectedIds
        .map((id) => profileMap.get(id))
        .filter(Boolean),
      incomingRequests: (pendingInRes.data ?? []).map((r) => ({
        ...r,
        profile: profileMap.get(r.sender_user_id) ?? null,
      })),
      outgoingRequests: (pendingOutRes.data ?? []).map((r) => ({
        ...r,
        profile: profileMap.get(r.receiver_user_id) ?? null,
      })),
      suggestions: directory.filter(
        (p) =>
          !connectedIds.includes(p.id) &&
          !(pendingOutRes.data ?? []).some((r) => r.receiver_user_id === p.id) &&
          !(pendingInRes.data ?? []).some((r) => r.sender_user_id === p.id)
      ),
      followersCount: (followersRes.data ?? []).length,
      followingIds: (followingRes.data ?? []).map((f) => f.following_user_id),
    });
  } catch (err) {
    return jsonError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user } = await requireUser();
    const raw = await request.json();
    const parsed = actionSchema.safeParse(raw);
    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid network action.", 400);
    }

    const { action, targetUserId, requestId, note } = parsed.data;
    const admin = createAdminClient();

    if (action === "send_request" && targetUserId) {
      if (targetUserId === user.id) {
        throw new AppError("VALIDATION_ERROR", "You cannot connect with yourself.", 400);
      }
      await admin.from("connection_requests").upsert(
        {
          sender_user_id: user.id,
          receiver_user_id: targetUserId,
          note: note?.trim() || null,
          status: "pending",
        },
        { onConflict: "sender_user_id,receiver_user_id" }
      );
      await createNotification({
        userId: targetUserId,
        category: "networking",
        title: "New connection request",
        body: `${user.user_metadata?.full_name || user.email} wants to connect with you on UpwardRole.`,
        href: "/network",
      });
      return jsonSuccess({ ok: true });
    }

    if (action === "accept_request" && requestId) {
      const { data: req } = await admin
        .from("connection_requests")
        .select("*")
        .eq("id", requestId)
        .eq("receiver_user_id", user.id)
        .maybeSingle();
      if (!req) throw new AppError("NOT_FOUND", "Request not found.", 404);

      await admin
        .from("connection_requests")
        .update({ status: "accepted" })
        .eq("id", requestId);

      const [a, b] = [req.sender_user_id, req.receiver_user_id].sort();
      await admin
        .from("user_connections")
        .upsert({ user_a_id: a, user_b_id: b }, { onConflict: "user_a_id,user_b_id" });

      await createNotification({
        userId: req.sender_user_id,
        category: "networking",
        title: "Connection accepted",
        body: `${user.user_metadata?.full_name || user.email} accepted your connection request.`,
        href: "/network",
      });
      return jsonSuccess({ ok: true });
    }

    if (action === "ignore_request" && requestId) {
      await admin
        .from("connection_requests")
        .update({ status: "ignored" })
        .eq("id", requestId)
        .eq("receiver_user_id", user.id);
      return jsonSuccess({ ok: true });
    }

    if (action === "withdraw_request" && requestId) {
      await admin
        .from("connection_requests")
        .update({ status: "withdrawn" })
        .eq("id", requestId)
        .eq("sender_user_id", user.id);
      return jsonSuccess({ ok: true });
    }

    if (action === "remove_connection" && targetUserId) {
      const [a, b] = [user.id, targetUserId].sort();
      await admin
        .from("user_connections")
        .delete()
        .eq("user_a_id", a)
        .eq("user_b_id", b);
      return jsonSuccess({ ok: true });
    }

    if (action === "follow" && targetUserId) {
      await admin
        .from("followers")
        .upsert(
          { follower_user_id: user.id, following_user_id: targetUserId },
          { onConflict: "follower_user_id,following_user_id" }
        );
      await createNotification({
        userId: targetUserId,
        category: "profile",
        title: "New follower",
        body: `${user.user_metadata?.full_name || user.email} started following you.`,
        href: "/network",
      });
      return jsonSuccess({ ok: true });
    }

    if (action === "unfollow" && targetUserId) {
      await admin
        .from("followers")
        .delete()
        .eq("follower_user_id", user.id)
        .eq("following_user_id", targetUserId);
      return jsonSuccess({ ok: true });
    }

    if (action === "block" && targetUserId) {
      await admin
        .from("blocked_users")
        .upsert(
          { blocker_user_id: user.id, blocked_user_id: targetUserId },
          { onConflict: "blocker_user_id,blocked_user_id" }
        );
      return jsonSuccess({ ok: true });
    }

    throw new AppError("VALIDATION_ERROR", "Missing required action parameters.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
