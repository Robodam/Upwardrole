"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Copy,
  Edit3,
  FileText,
  Loader2,
  MailOpen,
  Maximize2,
  Minimize2,
  Paperclip,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import {
  EmojiStickerPicker,
  StickerBadge,
  type StickerItem,
} from "@/components/messaging/emoji-sticker-picker";
import { InChatCallPanel, type CallSession } from "@/components/messages/in-chat-call-panel";
import { copyTextSafely, handleSafePaste } from "@/lib/sanitize/paste";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface Conversation {
  id: string;
  displayTitle: string;
  presenceLabel?: string;
  is_group: boolean;
  isArchived: boolean;
  isRequest: boolean;
  unread: boolean;
  unreadCount?: number;
  lastReadAt?: string | null;
}

interface MsgRow {
  id: string;
  sender_user_id: string;
  body: string;
  edited_at: string | null;
  created_at: string;
  attachment_url?: string | null;
  attachment_type?: "image" | "video" | "document" | null;
  attachment_name?: string | null;
  sticker_id?: string | null;
  message_type?: "text" | "sticker" | "call_event" | null;
  message_reactions?: Array<{ user_id: string; emoji: string }>;
}

interface MemberOption {
  id: string;
  full_name: string | null;
  headline: string | null;
}

const FILTERS = ["all", "unread", "groups", "personal", "archived", "requests"] as const;
const QUICK_REACTIONS = ["👍", "❤️", "🎉", "👏", "🔥"];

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
  const [uploading, setUploading] = React.useState(false);
  const [attachment, setAttachment] = React.useState<{
    url: string;
    mediaType: "image" | "video" | "document";
    filename: string;
    isGif?: boolean;
    mediaSource?: "upload" | "giphy" | "tenor" | "external";
  } | null>(null);
  const [expanded, setExpanded] = React.useState(false);
  const [lastReadSnapshot, setLastReadSnapshot] = React.useState<string | null>(null);
  const [showNewPicker, setShowNewPicker] = React.useState(false);
  const [people, setPeople] = React.useState<MemberOption[]>([]);
  const [error, setError] = React.useState<string | null>(null);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);
  const [activeCall, setActiveCall] = React.useState<CallSession | null>(null);
  const [incomingCall, setIncomingCall] = React.useState<CallSession | null>(null);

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

  const loadCalls = React.useCallback(async () => {
    const res = await fetch("/api/v1/messages/calls");
    if (res.ok) {
      const json = await res.json();
      setActiveCall(json.data.activeCall ?? null);
      setIncomingCall(json.data.incomingCall ?? null);
    }
  }, []);

  React.useEffect(() => {
    void load(activeId);
  }, [activeId, load]);

  React.useEffect(() => {
    void loadCalls();
    const timer = window.setInterval(() => void loadCalls(), 8000);
    return () => window.clearInterval(timer);
  }, [loadCalls]);

  async function openNewChat() {
    setShowNewPicker((v) => !v);
    const res = await fetch("/api/v1/network");
    if (res.ok) {
      const json = await res.json();
      const combined = [...(json.data.connections ?? []), ...(json.data.suggestions ?? [])];
      setPeople(
        Array.from(
          new Map(combined.map((p: MemberOption) => [p.id, p])).values()
        ) as MemberOption[]
      );
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "messages");
      const res = await fetch("/api/v1/media/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Upload failed.");
      setAttachment({
        url: json.data.url,
        mediaType: json.data.mediaType,
        filename: json.data.filename,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload file.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function sendSticker(sticker: StickerItem) {
    if (!activeId) return;
    setError(null);
    const res = await fetch("/api/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_message",
        conversationId: activeId,
        body: "",
        stickerId: sticker.id,
        messageType: "sticker",
      }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => null);
      setError(j?.error?.message ?? "Could not send sticker.");
      return;
    }
    void load(activeId);
  }

  async function startCall(callType: "audio" | "video") {
    if (!activeId) return;
    setError(null);
    const res = await fetch("/api/v1/messages/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "initiate", conversationId: activeId, callType }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not start call.");
      return;
    }
    setActiveCall(json.data.call);
  }

  async function callAction(
    action: "accept" | "decline" | "end" | "consent_recording",
    callId: string,
    consent?: boolean
  ) {
    await fetch("/api/v1/messages/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, callId, consent }),
    });
    await loadCalls();
    void load(activeId);
  }

  async function submitMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() && !attachment) return;
    setError(null);
    const payload = editingId
      ? { action: "edit_message", messageId: editingId, body: draft }
      : {
          action: "send_message",
          conversationId: activeId,
          body: draft,
          attachmentUrl: attachment?.url ?? null,
          attachmentType: attachment?.mediaType ?? null,
          attachmentName: attachment?.filename ?? null,
          isGif: Boolean(attachment?.isGif),
          mediaSource: attachment?.mediaSource ?? "upload",
          mediaAlt: attachment?.filename ?? null,
        };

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
    setAttachment(null);
    void load(activeId);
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

  const activeConv = conversations.find((c) => c.id === activeId);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <WorkspaceHeader
          badge="Messages"
          title="Professional messaging & calling"
          description="1:1 & group chat with safe copy/paste, emojis, stickers, reactions, attachments, a 15-minute edit window, and voice/video calls."
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={openNewChat}>
            <Plus className="h-4 w-4" /> New chat
          </Button>
          <Button size="sm" onClick={() => router.push("/interview-centre")}>
            <Video className="h-4 w-4" /> Start Mock Interview
          </Button>
        </div>
      </div>

      {/* Incoming or Active In-Chat Audio/Video Call */}
      {incomingCall && !activeCall && (
        <InChatCallPanel
          call={incomingCall}
          isIncoming
          onAccept={(id) => void callAction("accept", id)}
          onDecline={(id) => void callAction("decline", id)}
          onEnd={(id) => void callAction("end", id)}
          onToggleRecordingConsent={(id, c) => void callAction("consent_recording", id, c)}
        />
      )}
      {activeCall && (
        <InChatCallPanel
          call={activeCall}
          isIncoming={false}
          onAccept={(id) => void callAction("accept", id)}
          onDecline={(id) => void callAction("decline", id)}
          onEnd={(id) => void callAction("end", id)}
          onToggleRecordingConsent={(id, c) => void callAction("consent_recording", id, c)}
        />
      )}

      {showNewPicker && (
        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold text-ur-ink">Start a conversation with a member</p>
            <button type="button" onClick={() => setShowNewPicker(false)} className="text-ur-slate">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {people.length === 0 ? (
              <p className="text-xs text-ur-slate">No other members found yet.</p>
            ) : (
              people.map((p) => (
                <Button
                  key={p.id}
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const res = await fetch("/api/v1/messages", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "start_conversation", memberUserIds: [p.id] }),
                    });
                    if (res.ok) {
                      const json = await res.json();
                      setShowNewPicker(false);
                      setActiveId(json.data.conversation.id);
                      void load(json.data.conversation.id);
                    }
                  }}
                >
                  {p.full_name || "UpwardRole member"}
                </Button>
              ))
            )}
          </div>
        </Card>
      )}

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
                No conversations yet. Click &ldquo;New chat&rdquo; above to start messaging.
              </p>
            ) : (
              visibleConvs.map((c) => {
                const cnt = c.unreadCount ?? (c.unread ? 1 : 0);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setLastReadSnapshot(c.lastReadAt ?? null);
                      setActiveId(c.id);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-colors ${
                      activeId === c.id ? "bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]" : "hover:bg-ur-canvas"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className={`block truncate ${c.unread ? "font-bold" : "font-medium"}`}>
                        {c.displayTitle}
                      </span>
                      {c.presenceLabel && (
                        <span className="text-[10px] text-ur-slate">{c.presenceLabel}</span>
                      )}
                    </div>
                    {cnt > 0 && <Badge variant="emerald">{cnt}</Badge>}
                  </button>
                );
              })
            )}
          </div>
        </Card>

        <Card
          className={
            expanded
              ? "fixed inset-3 z-50 flex flex-col p-4 shadow-2xl sm:inset-6"
              : "flex min-h-[460px] flex-col p-4 lg:col-span-2"
          }
        >
          {!activeId ? (
            <div className="flex flex-1 items-center justify-center text-sm text-ur-slate">
              Select a conversation or click &ldquo;New chat&rdquo; to begin.
            </div>
          ) : (
            <>
              {/* Conversation Header with Voice & Video Call Controls */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-ur-border pb-3">
                <div>
                  <p className="font-display text-sm font-semibold text-ur-ink">
                    {activeConv?.displayTitle ?? "Conversation"}
                  </p>
                  <p className="text-[11px] text-ur-slate">
                    {activeConv?.is_group
                      ? "Group chat"
                      : activeConv?.presenceLabel
                        ? `${activeConv.presenceLabel} · Direct conversation`
                        : "Direct conversation"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void startCall("audio")}
                    aria-label="Start audio call"
                  >
                    <Phone className="h-3.5 w-3.5 text-ur-emerald-text" /> Audio call
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void startCall("video")}
                    aria-label="Start video call"
                  >
                    <Video className="h-3.5 w-3.5 text-ur-emerald-text" /> Video call
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title="Mark conversation as unread"
                    aria-label="Mark conversation as unread"
                    onClick={async () => {
                      await fetch("/api/v1/messages", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ action: "mark_unread", conversationId: activeId }),
                      });
                      await load(null);
                    }}
                  >
                    <MailOpen className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title={expanded ? "Restore chat" : "Expand chat"}
                    aria-label={expanded ? "Restore chat" : "Expand chat"}
                    onClick={() => setExpanded((v) => !v)}
                  >
                    {expanded ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <div className="flex-1 space-y-2.5 overflow-y-auto pb-4">
                {messages.map((m, idx) => {
                  const mine = m.sender_user_id === currentUserId;
                  const lastReadMs = lastReadSnapshot ? new Date(lastReadSnapshot).getTime() : 0;
                  const msgMs = new Date(m.created_at).getTime();
                  const prevMs = idx > 0 ? new Date(messages[idx - 1]!.created_at).getTime() : 0;
                  const showNewDivider =
                    Boolean(lastReadSnapshot) &&
                    !mine &&
                    msgMs > lastReadMs &&
                    (idx === 0 || prevMs <= lastReadMs);
                  const canEdit =
                    mine &&
                    m.message_type !== "call_event" &&
                    Date.now() - new Date(m.created_at).getTime() <= 15 * 60 * 1000;

                  if (m.message_type === "call_event") {
                    return (
                      <div key={m.id} className="flex justify-center py-1">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-ur-border bg-ur-canvas px-3 py-1 text-[11px] text-ur-slate">
                          <Phone className="h-3 w-3" /> {m.body}
                        </span>
                      </div>
                    );
                  }

                  const reactionCounts = new Map<string, number>();
                  for (const r of m.message_reactions ?? []) {
                    reactionCounts.set(r.emoji, (reactionCounts.get(r.emoji) ?? 0) + 1);
                  }

                  return (
                    <React.Fragment key={m.id}>
                      {showNewDivider && (
                        <div className="my-2 flex items-center gap-2 text-[10px] font-semibold text-ur-emerald-text uppercase">
                          <span className="h-px flex-1 bg-ur-emerald/35" />
                          <span>New messages</span>
                          <span className="h-px flex-1 bg-ur-emerald/35" />
                        </div>
                      )}
                      <div
                        className={`group max-w-[82%] space-y-1 rounded-xl px-3.5 py-2.5 text-xs ${
                        mine
                          ? "ml-auto bg-ur-forest text-white dark:text-[#08130e]"
                          : "border border-ur-border bg-ur-canvas text-ur-ink"
                      }`}
                    >
                      {m.sticker_id && <StickerBadge stickerId={m.sticker_id} compact />}
                      {m.attachment_url && m.attachment_type === "image" && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.attachment_url}
                          alt={m.attachment_name ?? "Image"}
                          className="max-h-56 rounded-lg object-cover"
                        />
                      )}
                      {m.attachment_url && m.attachment_type === "video" && (
                        <video src={m.attachment_url} controls className="max-h-56 rounded-lg" />
                      )}
                      {m.attachment_url && m.attachment_type === "document" && (
                        <a
                          href={m.attachment_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 underline"
                        >
                          <FileText className="h-3.5 w-3.5" /> {m.attachment_name ?? "Document"}
                        </a>
                      )}
                      {m.body && !m.sticker_id && <p className="whitespace-pre-wrap">{m.body}</p>}

                      {reactionCounts.size > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {Array.from(reactionCounts.entries()).map(([emoji, count]) => (
                            <span
                              key={emoji}
                              className="rounded-full bg-black/15 px-1.5 py-0.5 text-[10px]"
                            >
                              {emoji} {count}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] opacity-80">
                        <span>{new Date(m.created_at).toLocaleTimeString()}</span>
                        {m.edited_at && <span>(edited)</span>}
                        {m.body && !m.sticker_id && (
                          <button
                            type="button"
                            aria-label="Copy message"
                            onClick={async () => {
                              const ok = await copyTextSafely(m.body);
                              if (ok) {
                                setCopiedId(m.id);
                                window.setTimeout(() => setCopiedId(null), 1500);
                              }
                            }}
                          >
                            {copiedId === m.id ? "Copied" : <Copy className="h-3 w-3" />}
                          </button>
                        )}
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
                              void load(activeId);
                            }}
                            aria-label="Delete message"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                        <span className="ml-auto hidden gap-0.5 group-hover:inline-flex">
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              aria-label={`React with ${emoji}`}
                              onClick={async () => {
                                await fetch("/api/v1/messages", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "react", messageId: m.id, emoji }),
                                });
                                void load(activeId);
                              }}
                              className="rounded px-0.5 hover:scale-125"
                            >
                              {emoji}
                            </button>
                          ))}
                        </span>
                      </div>
                    </div>
                    </React.Fragment>
                  );
                })}
              </div>

              {error && <p className="mb-2 text-xs text-[var(--ur-rose-text)]">{error}</p>}
              {attachment && (
                <div className="mb-2 flex items-center justify-between rounded-lg bg-ur-canvas px-3 py-1.5 text-xs">
                  <span>Attached: {attachment.filename}</span>
                  <button type="button" onClick={() => setAttachment(null)}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <form
                onSubmit={submitMessage}
                className="flex items-center gap-2 border-t border-ur-border pt-3"
              >
                <label
                  className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-ur-border bg-ur-canvas text-ur-slate hover:text-ur-ink"
                  title="Upload image, video, or PDF/DOCX"
                >
                  {uploading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                  <input
                    type="file"
                    accept="image/*,video/*,.pdf,.docx"
                    onChange={handleFile}
                    className="hidden"
                  />
                </label>
                <EmojiStickerPicker
                  onSelectEmoji={(emoji) => setDraft((d) => `${d}${emoji}`)}
                  onSelectSticker={sendSticker}
                  onSelectGif={(gif) =>
                    setAttachment({
                      url: gif.url,
                      mediaType: "image",
                      filename: gif.title,
                      isGif: true,
                      mediaSource: gif.source,
                    })
                  }
                  buttonClassName="h-10 w-10 rounded-[10px]"
                />
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onPaste={(e) => handleSafePaste(e, draft, setDraft, 4000)}
                  placeholder={
                    editingId
                      ? "Edit message (15-min window)..."
                      : "Write or paste a message..."
                  }
                  className="h-10 flex-1 rounded-[10px] border border-ur-border bg-ur-canvas px-3 text-sm"
                />
                <Button type="submit" disabled={uploading || (!draft.trim() && !attachment)}>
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
