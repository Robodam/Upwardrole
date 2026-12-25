"use client";

import * as React from "react";
import { Flag, Heart, MessageSquare, Repeat2, Trash2 } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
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
  likes_count: number;
  comments_count: number;
  reshares_count: number;
  created_at: string;
  canDelete: boolean;
  comments: Array<{ id: string; authorName: string; body: string; created_at: string }>;
}

export default function CommunityPage() {
  const [posts, setPosts] = React.useState<PostRow[]>([]);
  const [likedIds, setLikedIds] = React.useState<Set<string>>(new Set());
  const [postType, setPostType] = React.useState("update");
  const [body, setBody] = React.useState("");
  const [visibility, setVisibility] = React.useState("public");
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

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    await fetch("/api/v1/community", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_post", postType, body, visibility }),
    });
    setBody("");
    load();
  }

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Community"
        title="Professional updates, achievements & career insights"
        description="Share career milestones, CV tips, and opportunities with the UpwardRole network."
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Share an update</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={publish} className="space-y-3">
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share a career milestone, learning resource, or tip..."
              className="w-full rounded-[10px] border border-ur-border bg-ur-canvas p-3 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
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
              <Button type="submit" size="sm">Publish</Button>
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
                <div className="flex flex-wrap items-center gap-2 border-t border-ur-border pt-2.5 text-xs">
                  <Button
                    size="sm"
                    variant="ghost"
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
                  className="flex gap-2"
                >
                  <input
                    value={commentDrafts[p.id] ?? ""}
                    onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    placeholder="Add a comment..."
                    className="h-8 flex-1 rounded-lg border border-ur-border bg-ur-canvas px-2.5 text-xs"
                  />
                  <Button size="sm" variant="outline" type="submit">Post</Button>
                </form>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
