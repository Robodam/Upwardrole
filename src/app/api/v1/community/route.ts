import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createNotification } from "@/lib/notifications/server";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_post"),
    postType: z.enum(["update", "article", "achievement", "job_share", "cv_tip"]).default("update"),
    title: z.string().max(160).optional(),
    body: z.string().min(1).max(5000),
    mediaUrl: z.string().url().max(600).nullable().optional(),
    mediaType: z.enum(["image", "video"]).nullable().optional(),
    visibility: z.enum(["public", "connections", "private"]).default("public"),
  }),
  z.object({
    action: z.literal("toggle_like"),
    postId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("comment"),
    postId: z.string().uuid(),
    body: z.string().min(1).max(1500),
  }),
  z.object({
    action: z.literal("reshare"),
    postId: z.string().uuid(),
    body: z.string().max(1000).optional().default(""),
  }),
  z.object({
    action: z.literal("delete_post"),
    postId: z.string().uuid(),
  }),
]);

async function isAllowedByAuthorRule(
  admin: ReturnType<typeof createAdminClient>,
  authorId: string,
  actorId: string | null,
  rule: string | null | undefined
): Promise<boolean> {
  if (!actorId) return false;
  if (authorId === actorId) return true;
  if (!rule || rule === "everyone") return true;
  if (rule === "nobody") return false;
  // connections-only
  const { data } = await admin
    .from("user_connections")
    .select("user_a_id")
    .or(
      `and(user_a_id.eq.${authorId},user_b_id.eq.${actorId}),and(user_a_id.eq.${actorId},user_b_id.eq.${authorId})`
    )
    .maybeSingle();
  return Boolean(data);
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const admin = createAdminClient();

    const { data: posts, error } = await admin
      .from("community_posts")
      .select("*, post_comments(id, author_user_id, body, created_at)")
      .eq("status", "published")
      .eq("visibility", "public")
      .order("created_at", { ascending: false })
      .limit(40);

    if (error?.code === "42P01") {
      return jsonSuccess({ posts: [], likedIds: [], migrationPending: true });
    }

    // Filter out admin-hidden or soft-deleted posts if migration 0008 columns exist
    const list = (posts ?? []).filter(
      (p) => !p.is_hidden && !p.deleted_at
    );

    const authorIds = Array.from(
      new Set([
        ...list.map((p) => p.author_user_id),
        ...list.flatMap((p) =>
          (p.post_comments ?? []).map((c: { author_user_id: string }) => c.author_user_id)
        ),
      ])
    );

    // Fetch profiles gracefully whether or not migration 0008 columns exist
    let profs: Array<Record<string, unknown>> = [];
    if (authorIds.length > 0) {
      const pRes = await admin
        .from("profiles")
        .select("id, full_name, headline, avatar_url, allow_likes, allow_comments, allow_reshares")
        .in("id", authorIds);
      if (pRes.error?.code === "42703") {
        const fallback = await admin
          .from("profiles")
          .select("id, full_name, headline, avatar_url")
          .in("id", authorIds);
        profs = fallback.data ?? [];
      } else {
        profs = pRes.data ?? [];
      }
    }
    const profMap = new Map(profs.map((p) => [p.id as string, p]));

    let connectionSet = new Set<string>();
    if (user) {
      const { data: conns } = await admin
        .from("user_connections")
        .select("user_a_id, user_b_id")
        .or(`user_a_id.eq.${user.id},user_b_id.eq.${user.id}`);
      connectionSet = new Set(
        (conns ?? []).map((c) => (c.user_a_id === user.id ? c.user_b_id : c.user_a_id))
      );
    }

    let likedIds: string[] = [];
    if (user && list.length > 0) {
      const { data: likes } = await admin
        .from("post_likes")
        .select("post_id")
        .eq("user_id", user.id);
      likedIds = (likes ?? []).map((l) => l.post_id);
    }

    const canDo = (authorId: string, rule: unknown): boolean => {
      if (!user) return false;
      if (authorId === user.id) return true;
      const r = typeof rule === "string" ? rule : "everyone";
      if (r === "everyone") return true;
      if (r === "nobody") return false;
      return connectionSet.has(authorId);
    };

    return jsonSuccess({
      posts: list.map((p) => {
        const author = profMap.get(p.author_user_id);
        return {
          ...p,
          authorName: (author?.full_name as string | null) ?? "UpwardRole member",
          authorHeadline: (author?.headline as string | null) ?? "",
          authorAvatarUrl: (author?.avatar_url as string | null) ?? null,
          canDelete: Boolean(user && p.author_user_id === user.id),
          canLike: canDo(p.author_user_id, author?.allow_likes),
          canComment: canDo(p.author_user_id, author?.allow_comments),
          canReshare: canDo(p.author_user_id, author?.allow_reshares),
          comments: (p.post_comments ?? []).map(
            (c: { id: string; author_user_id: string; body: string; created_at: string }) => ({
              ...c,
              authorName: (profMap.get(c.author_user_id)?.full_name as string | null) ?? "Member",
            })
          ),
        };
      }),
      likedIds,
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
      throw new AppError("VALIDATION_ERROR", "Please check your post details.", 400);
    }

    const admin = createAdminClient();
    const d = parsed.data;

    if (d.action === "create_post") {
      const { data: post, error } = await admin
        .from("community_posts")
        .insert({
          author_user_id: user.id,
          post_type: d.postType,
          title: d.title?.trim() || null,
          body: d.body.trim(),
          media_url: d.mediaUrl ?? null,
          media_type: d.mediaType ?? null,
          visibility: d.visibility,
          status: "published",
        })
        .select("*")
        .single();
      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);
      return jsonSuccess({ post }, 201);
    }

    if (d.action === "toggle_like") {
      const { data: post } = await admin
        .from("community_posts")
        .select("likes_count, author_user_id")
        .eq("id", d.postId)
        .maybeSingle();
      if (!post) throw new AppError("NOT_FOUND", "Post not found.", 404);

      // Server-side enforcement of author's allow_likes content control
      const { data: author } = await admin
        .from("profiles")
        .select("allow_likes")
        .eq("id", post.author_user_id)
        .maybeSingle();
      const allowed = await isAllowedByAuthorRule(
        admin,
        post.author_user_id,
        user.id,
        author?.allow_likes as string | undefined
      );
      if (!allowed) {
        throw new AppError(
          "FORBIDDEN",
          "The author has disabled likes on their content.",
          403
        );
      }

      const { data: existing } = await admin
        .from("post_likes")
        .select("post_id")
        .eq("post_id", d.postId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (existing) {
        await admin
          .from("post_likes")
          .delete()
          .eq("post_id", d.postId)
          .eq("user_id", user.id);
        await admin
          .from("community_posts")
          .update({ likes_count: Math.max(0, (post.likes_count ?? 1) - 1) })
          .eq("id", d.postId);
        return jsonSuccess({ liked: false });
      }

      await admin.from("post_likes").insert({ post_id: d.postId, user_id: user.id });
      await admin
        .from("community_posts")
        .update({ likes_count: (post.likes_count ?? 0) + 1 })
        .eq("id", d.postId);

      if (post.author_user_id && post.author_user_id !== user.id) {
        await createNotification({
          userId: post.author_user_id,
          category: "content",
          title: "Someone liked your post",
          body: `${user.user_metadata?.full_name || user.email} liked your community update.`,
          href: "/community",
        });
      }
      return jsonSuccess({ liked: true });
    }

    if (d.action === "comment") {
      const { data: post } = await admin
        .from("community_posts")
        .select("comments_count, author_user_id")
        .eq("id", d.postId)
        .maybeSingle();
      if (!post) throw new AppError("NOT_FOUND", "Post not found.", 404);

      // Server-side enforcement of author's allow_comments content control
      const { data: author } = await admin
        .from("profiles")
        .select("allow_comments")
        .eq("id", post.author_user_id)
        .maybeSingle();
      const allowed = await isAllowedByAuthorRule(
        admin,
        post.author_user_id,
        user.id,
        author?.allow_comments as string | undefined
      );
      if (!allowed) {
        throw new AppError(
          "FORBIDDEN",
          "The author has disabled comments on their content.",
          403
        );
      }

      const { data: comment, error } = await admin
        .from("post_comments")
        .insert({
          post_id: d.postId,
          author_user_id: user.id,
          body: d.body.trim(),
        })
        .select("*")
        .single();
      if (error) throw new AppError("INTERNAL_ERROR", error.message, 500);

      await admin
        .from("community_posts")
        .update({ comments_count: (post.comments_count ?? 0) + 1 })
        .eq("id", d.postId);

      if (post.author_user_id && post.author_user_id !== user.id) {
        await createNotification({
          userId: post.author_user_id,
          category: "content",
          title: "New comment on your post",
          body: d.body.trim().slice(0, 120),
          href: "/community",
        });
      }
      return jsonSuccess({ comment }, 201);
    }

    if (d.action === "reshare") {
      const { data: orig } = await admin
        .from("community_posts")
        .select("reshares_count, body, author_user_id")
        .eq("id", d.postId)
        .maybeSingle();
      if (!orig) throw new AppError("NOT_FOUND", "Post not found.", 404);

      // Server-side enforcement of author's allow_reshares content control
      const { data: author } = await admin
        .from("profiles")
        .select("allow_reshares")
        .eq("id", orig.author_user_id)
        .maybeSingle();
      const allowed = await isAllowedByAuthorRule(
        admin,
        orig.author_user_id,
        user.id,
        author?.allow_reshares as string | undefined
      );
      if (!allowed) {
        throw new AppError(
          "FORBIDDEN",
          "The author has disabled reshares of their content.",
          403
        );
      }

      await admin.from("community_posts").insert({
        author_user_id: user.id,
        post_type: "update",
        body: d.body.trim() || orig.body,
        reshare_of_id: d.postId,
        visibility: "public",
        status: "published",
      });
      await admin
        .from("community_posts")
        .update({ reshares_count: (orig.reshares_count ?? 0) + 1 })
        .eq("id", d.postId);
      return jsonSuccess({ reshared: true }, 201);
    }

    if (d.action === "delete_post") {
      await admin
        .from("community_posts")
        .delete()
        .eq("id", d.postId)
        .eq("author_user_id", user.id);
      return jsonSuccess({ deleted: true });
    }

    throw new AppError("VALIDATION_ERROR", "Unsupported action.", 400);
  } catch (err) {
    return jsonError(err);
  }
}
