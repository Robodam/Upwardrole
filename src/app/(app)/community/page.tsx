"use client";

import * as React from "react";
import { Copy, Flag, Heart, Image as ImageIcon, Loader2, MessageSquare, Repeat2, Trash2, Video, X } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { EmojiStickerPicker } from "@/components/messaging/emoji-sticker-picker";
import { copyTextSafely, handleSafePaste } from "@/lib/sanitize/paste";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface PostRow {
  id: string;
  authorName: string;
  authorHeadline: string;
  post_type: string;
  title: string | null;
  body: string;
  media_url: string | null;
  media_type: "image" | "video" | null;
  likes_count: number;
  comments_count: number;
  reshares_count: number;
  created_at: string;
  canDelete: boolean;
  canLike?: boolean;
  canComment?: boolean;
  canReshare?: boolean;
  comments: Array<{ id: string; authorName: string; body: string; created_at: string }>;
}

export default function CommunityPage() {
  const [posts, setPosts] = React.useState<PostRow[]>([]);
  const [likedIds, setLikedIds] = React.useState<Set<string>>(new Set());
  const [postType, setPostType] = React.useState("update");
  const [body, setBody] = React.useState("");
  const [visibility, setVisibility] = React.useState("public");
  const [media, setMedia] = React.useState<{ url: string; mediaType: "image" | "video"; filename: string } | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [uploadErr, setUploadErr] = React.useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = React.useState<Record<string, string>>({});

  const load = React.useCallback(async () => {
    const res = await fetch("/api/v1/community");
    if (res.ok) {
      const json = await res.json();
      setPosts(json.data.posts ?? []);
      setLikedIds(new Set(json.data.likedIds ?? []));
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function handleMediaUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "community");
      const res = await fetch("/api/v1/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Upload failed.");
      if (json.data.mediaType !== "image" && json.data.mediaType !== "video") {
        throw new Error("Community posts support images or videos.");
      }
      setMedia({
        url: json.data.url,
        mediaType: json.data.mediaType,
        filename: json.data.filename,
      });
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : "Could not upload media.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() && !media) return;
    await fetch("/api/v1/community", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_post",
        postType,
        body: body.trim() || (media?.mediaType === "video" ? "Shared a video" : "Shared a photo"),
        mediaUrl: media?.url ?? null,
        mediaType: media?.mediaType ?? null,
        visibility,
      }),
    });
    setBody("");
    setMedia(null);
    load();
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Community"
        title="Professional updates, photos, videos & career insights"
        description="Share career milestones, images, videos, CV tips, and opportunities with the UpwardRole network."
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Share a post, photo, or video</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={publish} className="space-y-3">
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onPaste={(e) => handleSafePaste(e, body, setBody, 5000)}
              placeholder="Share or paste a career milestone, learning resource, photo, or video..."
              className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm"
            />
            {uploadErr && <p className="text-xs text-[var(--ur-rose-text)]">{uploadErr}</p>}
            {media && (
              <div className="relative inline-block overflow-hidden rounded-xl border border-ur-border">
                {media.mediaType === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={media.url} alt="Upload preview" className="max-h-56 w-auto object-cover" />
                ) : (
                  <video src={media.url} controls className="max-h-56" />
                )}
                <button
                  type="button"
                  onClick={() => setMedia(null)}
                  aria-label="Remove uploaded media"
                  className="absolute top-2 right-2 rounded-full bg-black/65 p-1 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-ur-border bg-ur-canvas px-3 text-xs font-medium text-ur-ink hover:border-ur-emerald/45">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5 text-ur-emerald-text" />}
                  Photo
                  <input type="file" accept="image/*" onChange={handleMediaUpload} className="hidden" />
                </label>
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-ur-border bg-ur-canvas px-3 text-xs font-medium text-ur-ink hover:border-ur-emerald/45">
                  {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Video className="h-3.5 w-3.5 text-ur-emerald-text" />}
                  Video
                  <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={handleMediaUpload} className="hidden" />
                </label>
                <EmojiStickerPicker
                  allowStickers={false}
                  onSelectEmoji={(emoji) => setBody((b) => `${b}${emoji}`)}
                  onSelectGif={(gif) =>
                    setMedia({
                      url: gif.url,
                      mediaType: "image",
                      filename: gif.title,
                    })
                  }
                />
                <select
                  value={postType}
                  onChange={(e) => setPostType(e.target.value)}
                  className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5 text-xs"
                >
                  <option value="update">Career update</option>
                  <option value="achievement">Achievement</option>
                  <option value="cv_tip">CV tip</option>
                  <option value="job_share">Job share</option>
                  <option value="article">Article</option>
                </select>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value)}
                  className="h-9 rounded-lg border border-ur-border bg-ur-canvas px-2.5 text-xs"
                >
                  <option value="public">Public</option>
                  <option value="connections">Connections only</option>
                  <option value="private">Private draft</option>
                </select>
              </div>
              <Button type="submit" size="sm" disabled={uploading || (!body.trim() && !media)}>
                Publish
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {posts.map((p) => {
          const liked = likedIds.has(p.id);
          return (
            <Card key={p.id}>
              <CardContent className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-semibold text-ur-ink">{p.authorName}</p>
                    <p className="text-[11px] text-ur-slate">
                      {p.authorHeadline || "Member"} · {new Date(p.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant="neutral">{p.post_type.replace(/_/g, " ")}</Badge>
                    {p.canDelete && (
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch("/api/v1/community", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ action: "delete_post", postId: p.id }),
                          });
                          load();
                        }}
                        aria-label="Delete post"
                        className="rounded p-1 text-ur-slate hover:text-ur-rose"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm whitespace-pre-wrap text-ur-ink">{p.body}</p>
                {p.media_url && p.media_type === "video" ? (
                  <video src={p.media_url} controls className="max-h-96 w-full rounded-xl bg-black" />
                ) : p.media_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.media_url} alt="Post attachment" className="max-h-96 w-full rounded-xl object-cover" />
                ) : null}
                <div className="flex flex-wrap items-center gap-2 border-t border-ur-border pt-2.5 text-xs">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={p.canLike === false}
                    title={p.canLike === false ? "Author disabled likes" : "Like post"}
                    onClick={async () => {
                      await fetch("/api/v1/community", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "toggle_like", postId: p.id }),
                      });
                      load();
                    }}
                  >
                    <Heart className={`h-3.5 w-3.5 ${liked ? "fill-ur-rose text-ur-rose" : ""}`} />
                    {p.likes_count}
                  </Button>
                  <span className="inline-flex items-center gap-1 px-2 text-ur-slate">
                    <MessageSquare className="h-3.5 w-3.5" /> {p.comments_count}
                  </span>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={p.canReshare === false}
                    title={p.canReshare === false ? "Author disabled reshares" : "Reshare post"}
                    onClick={async () => {
                      await fetch("/api/v1/community", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "reshare", postId: p.id }),
                      });
                      load();
                    }}
                  >
                    <Repeat2 className="h-3.5 w-3.5" /> {p.reshares_count}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void copyTextSafely(p.body)}
                    title="Copy post text"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto text-ur-slate"
                    onClick={async () => {
                      await fetch("/api/v1/moderation/reports", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ targetType: "post", targetId: p.id, reason: "inappropriate" }),
                      });
                    }}
                  >
                    <Flag className="h-3.5 w-3.5" /> Report
                  </Button>
                </div>

                {p.comments.length > 0 && (
                  <div className="space-y-1.5 rounded-xl bg-ur-canvas p-3 text-xs">
                    {p.comments.map((c) => (
                      <p key={c.id}>
                        <strong className="text-ur-ink">{c.authorName}:</strong>{" "}
                        <span className="text-ur-slate">{c.body}</span>
                      </p>
                    ))}
                  </div>
                )}

                {p.canComment === false ? (
                  <p className="text-[11px] text-ur-slate">
                    Comments are turned off by the author.
                  </p>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const text = (commentDrafts[p.id] ?? "").trim();
                      if (!text) return;
                      await fetch("/api/v1/community", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "comment", postId: p.id, body: text }),
                      });
                      setCommentDrafts((prev) => ({ ...prev, [p.id]: "" }));
                      load();
                    }}
                    className="flex items-center gap-2"
                  >
                    <EmojiStickerPicker
                      allowStickers={false}
                      allowGifs={false}
                      onSelectEmoji={(emoji) =>
                        setCommentDrafts((prev) => ({
                          ...prev,
                          [p.id]: `${prev[p.id] ?? ""}${emoji}`,
                        }))
                      }
                      buttonClassName="h-8 w-8 rounded-lg"
                    />
                    <input
                      value={commentDrafts[p.id] ?? ""}
                      onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      onPaste={(e) =>
                        handleSafePaste(e, commentDrafts[p.id] ?? "", (next) =>
                          setCommentDrafts((prev) => ({ ...prev, [p.id]: next }))
                        , 1500)
                      }
                      placeholder="Add a comment..."
                      className="h-8 flex-1 rounded-lg border border-ur-border bg-ur-canvas px-2.5 text-xs"
                    />
                    <Button size="sm" variant="outline" type="submit">Post</Button>
                  </form>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
