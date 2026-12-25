"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Edit3, Search, Send, Trash2, Video } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface Conversation {
  id: string;
  displayTitle: string;
  is_group: boolean;
  isArchived: boolean;
  isRequest: boolean;
  unread: boolean;
}

interface MsgRow {
  id: string;
  sender_user_id: string;
  body: string;
  edited_at: string | null;
  created_at: string;
}

const FILTERS = ["all", "unread", "groups", "personal", "archived", "requests"] as const;

export default function MessagesPage() {
  const router = useRouter();
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<MsgRow[]>([]);
  const [currentUserId, setCurrentUserId] = React.useState("");
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]>("all");
  const [search, setSearch] = React.useState("");
  const [draft, setDraft] = React.useState("");
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async (convId?: string | null) => {
    const qs = convId ? `?conversationId=${convId}` : "";
    const res = await fetch(`/api/v1/messages${qs}`);
    if (res.ok) {
      const json = await res.json();
      setConversations(json.data.conversations ?? []);
      setMessages(json.data.messages ?? []);
      if (json.data.currentUserId) setCurrentUserId(json.data.currentUserId);
    }
  }, []);

  React.useEffect(() => {
    load(activeId);
  }, [activeId, load]);

  async function submitMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setError(null);
    const payload = editingId
      ? { action: "edit_message", messageId: editingId, body: draft }
      : { action: "send_message", conversationId: activeId, body: draft };

    const res = await fetch("/api/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not send message.");
      return;
    }
    setDraft("");
    setEditingId(null);
    load(activeId);
  }

  const visibleConvs = conversations.filter((c) => {
    if (search && !c.displayTitle.toLowerCase().includes(search.toLowerCase())) return false;
    if (filter === "unread") return c.unread;
    if (filter === "groups") return c.is_group;
    if (filter === "personal") return !c.is_group;
    if (filter === "archived") return c.isArchived;
    if (filter === "requests") return c.isRequest;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <WorkspaceHeader
          badge="Messages"
          title="Professional messaging"
          description="One-to-one & group conversations with a 15-minute edit window, filters, and quick mock-interview invites."
        />
        <Button size="sm" onClick={() => router.push("/interview-centre")}>
          <Video className="h-4 w-4" />
          Start Mock Interview
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ur-slate" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search conversations..."
              className="h-9 w-full rounded-lg border border-ur-border bg-ur-canvas pr-3 pl-8 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-2 py-0.5 text-[11px] capitalize ${
                  filter === f
                    ? "bg-ur-forest text-white dark:text-[#08130e]"
                    : "bg-ur-surface-muted text-ur-slate"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            {visibleConvs.length === 0 ? (
              <p className="py-6 text-center text-xs text-ur-slate">
                No conversations match. Connect with someone in Network to start chatting.
              </p>
            ) : (
              visibleConvs.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveId(c.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                    activeId === c.id ? "bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]" : "hover:bg-ur-canvas"
                  }`}
                >
                  <span className="truncate font-semibold">{c.displayTitle}</span>
                  {c.unread && <Badge variant="emerald">New</Badge>}
                </button>
              ))
            )}
          </div>
        </Card>

        <Card className="flex min-h-[420px] flex-col p-4 lg:col-span-2">
          {!activeId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-ur-slate">
              Select a conversation to view messages or launch a mock interview.
            </div>
          ) : (
            <>
              <div className="flex-1 space-y-2.5 overflow-y-auto pb-4">
                {messages.map((m) => {
                  const mine = m.sender_user_id === currentUserId;
                  const canEdit =
                    mine && Date.now() - new Date(m.created_at).getTime() <= 15 * 60 * 1000;
                  return (
                    <div
                      key={m.id}
                      className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-xs ${
                        mine
                          ? "ml-auto bg-ur-forest text-white dark:text-[#08130e]"
                          : "border border-ur-border bg-ur-canvas text-ur-ink"
                      }`}
                    >
                      <p>{m.body}</p>
                      <div className="mt-1 flex items-center gap-2 text-[10px] opacity-75">
                        <span>{new Date(m.created_at).toLocaleTimeString()}</span>
                        {m.edited_at && <span>(edited)</span>}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(m.id);
                              setDraft(m.body);
                            }}
                            aria-label="Edit message"
                          >
                            <Edit3 className="h-3 w-3" />
                          </button>
                        )}
                        {mine && (
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch("/api/v1/messages", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "delete_message", messageId: m.id }),
                              });
                              load(activeId);
                            }}
                            aria-label="Delete message"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {error && <p className="mb-2 text-xs text-[var(--ur-rose-text)]">{error}</p>}
              <form onSubmit={submitMessage} className="flex gap-2 border-t border-ur-border pt-3">
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={editingId ? "Edit message (15-min window)..." : "Write a message..."}
                  className="h-10 flex-1 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                />
                <Button type="submit">
                  <Send className="h-4 w-4" />
                  {editingId ? "Save" : "Send"}
                </Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
