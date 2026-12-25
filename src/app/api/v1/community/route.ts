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

    const list = posts ?? [];
    const authorIds = Array.from(
      new Set([
        ...list.map((p) => p.author_user_id),
        ...list.flatMap((p) =>
          (p.post_comments ?? []).map((c: { author_user_id: string }) => c.author_user_id)
        ),
      ])
    );

    const { data: profs } =
      authorIds.length > 0
        ? await admin
            .from("profiles")
            .select("id, full_name, headline")
            .in("id", authorIds)
        : { data: [] };
    const profMap = new Map((profs ?? []).map((p) => [p.id, p]));

    let likedIds: string[] = [];
    if (user && list.length > 0) {
      const { data: likes } = await admin
        .from("post_likes")
        .select("post_id")
        .eq("user_id", user.id);
      likedIds = (likes ?? []).map((l) => l.post_id);
    }

    return jsonSuccess({
      posts: list.map((p) => ({
        ...p,
        authorName: profMap.get(p.author_user_id)?.full_name ?? "UpwardRole member",
        authorHeadline: profMap.get(p.author_user_id)?.headline ?? "",
        canDelete: Boolean(user && p.author_user_id === user.id),
        comments: (p.post_comments ?? []).map(
          (c: { id: string; author_user_id: string; body: string; created_at: string }) => ({
            ...c,
            authorName: profMap.get(c.author_user_id)?.full_name ?? "Member",
          })
        ),
      })),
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
      const { data: existing } = await admin
        .from("post_likes")
        .select("post_id")
        .eq("post_id", d.postId)
        .eq("user_id", user.id)
        .maybeSingle();

      const { data: post } = await admin
        .from("community_posts")
        .select("likes_count, author_user_id")
        .eq("id", d.postId)
        .maybeSingle();

      if (existing) {
        await admin
          .from("post_likes")
          .delete()
          .eq("post_id", d.postId)
          .eq("user_id", user.id);
        await admin
          .from("community_posts")
          .update({ likes_count: Math.max(0, (post?.likes_count ?? 1) - 1) })
          .eq("id", d.postId);
        return jsonSuccess({ liked: false });
      }

      await admin.from("post_likes").insert({ post_id: d.postId, user_id: user.id });
      await admin
        .from("community_posts")
        .update({ likes_count: (post?.likes_count ?? 0) + 1 })
        .eq("id", d.postId);

      if (post?.author_user_id && post.author_user_id !== user.id) {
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

      const { data: post } = await admin
        .from("community_posts")
        .select("comments_count, author_user_id")
        .eq("id", d.postId)
        .maybeSingle();

      await admin
        .from("community_posts")
        .update({ comments_count: (post?.comments_count ?? 0) + 1 })
        .eq("id", d.postId);

      if (post?.author_user_id && post.author_user_id !== user.id) {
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
        .select("reshares_count, body")
        .eq("id", d.postId)
        .maybeSingle();
      if (!orig) throw new AppError("NOT_FOUND", "Post not found.", 404);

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
