"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  FileText,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  Paperclip,
  Phone,
  Plus,
  Send,
  Video,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UR_EASE } from "@/components/motion/motion-primitives";
import { EmojiStickerPicker, StickerBadge } from "@/components/messaging/emoji-sticker-picker";
import { InChatCallPanel, type CallSession } from "@/components/messages/in-chat-call-panel";
import { handleSafePaste } from "@/lib/sanitize/paste";
import { useLanguage } from "@/components/i18n/language-provider";
import { useUiStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";

interface Conversation {
  id: string;
  displayTitle: string;
  presenceLabel?: string;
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
}

interface DirectoryPerson {
  id: string;
  full_name: string | null;
  headline: string | null;
}

export function FloatingMessagesDock() {
  const { t } = useLanguage();
  const setAssistantOpen = useUiStore((s) => s.setAssistantOpen);
  const [open, setOpen] = React.useState(false);
  const [expanded, setExpanded] = React.useState(false);
  const [view, setView] = React.useState<"list" | "chat" | "new">("list");
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = React.useState<Conversation | null>(null);
  const [messages, setMessages] = React.useState<MsgRow[]>([]);
  const [people, setPeople] = React.useState<DirectoryPerson[]>([]);
  const [currentUserId, setCurrentUserId] = React.useState("");
  const [draft, setDraft] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const [sending, setSending] = React.useState(false);
  const [pendingAttachment, setPendingAttachment] = React.useState<{
    url: string;
    mediaType: "image" | "video" | "document";
    filename: string;
    isGif?: boolean;
    mediaSource?: "upload" | "giphy" | "tenor" | "external";
  } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [activeCall, setActiveCall] = React.useState<CallSession | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  async function initiateDockCall(callType: "audio" | "video") {
    if (!activeConv) return;
    setError(null);
    const res = await fetch("/api/v1/messages/calls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "initiate", conversationId: activeConv.id, callType }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not start call.");
      return;
    }
    setActiveCall(json.data.call);
  }

  const loadConversations = React.useCallback(async (convId?: string | null) => {
    try {
      const qs = convId ? `?conversationId=${convId}` : "";
      const res = await fetch(`/api/v1/messages${qs}`);
      if (!res.ok) return;
      const json = await res.json();
      setConversations(json.data.conversations ?? []);
      if (convId) setMessages(json.data.messages ?? []);
      if (json.data.currentUserId) setCurrentUserId(json.data.currentUserId);
    } catch {
      // Silent
    }
  }, []);

  React.useEffect(() => {
    if (!open) return;
    void loadConversations(activeConv?.id ?? null);
  }, [open, activeConv?.id, loadConversations]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, view]);

  async function openNewChat() {
    setView("new");
    setError(null);
    try {
      const res = await fetch("/api/v1/network");
      if (res.ok) {
        const json = await res.json();
        const combined = [
          ...(json.data.connections ?? []),
          ...(json.data.suggestions ?? []),
        ];
        const unique = Array.from(
          new Map(combined.map((p: DirectoryPerson) => [p.id, p])).values()
        ) as DirectoryPerson[];
        setPeople(unique);
      }
    } catch {
      setError("Could not load members right now.");
    }
  }

  async function startChatWith(person: DirectoryPerson) {
    setError(null);
    const res = await fetch("/api/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "start_conversation",
        memberUserIds: [person.id],
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not start conversation.");
      return;
    }
    const conv: Conversation = {
      id: json.data.conversation.id,
      displayTitle: person.full_name || "Conversation",
      unread: false,
    };
    setActiveConv(conv);
    setMessages([]);
    setView("chat");
    void loadConversations(conv.id);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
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
      setPendingAttachment({
        url: json.data.url,
        mediaType: json.data.mediaType,
        filename: json.data.filename,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload attachment.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || (!draft.trim() && !pendingAttachment)) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_message",
          conversationId: activeConv.id,
          body: draft.trim(),
          attachmentUrl: pendingAttachment?.url ?? null,
          attachmentType: pendingAttachment?.mediaType ?? null,
          attachmentName: pendingAttachment?.filename ?? null,
          isGif: Boolean(pendingAttachment?.isGif),
          mediaSource: pendingAttachment?.mediaSource ?? "upload",
          mediaAlt: pendingAttachment?.filename ?? null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error?.message ?? "Could not send message.");
      setDraft("");
      setPendingAttachment(null);
      await loadConversations(activeConv.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed.");
    } finally {
      setSending(false);
    }
  }

  const unreadCount = conversations.reduce(
    (sum, c) => sum + (c.unreadCount ?? (c.unread ? 1 : 0)),
    0
  );

  return (
    <>
      {/* Fixed bottom docked Messages launcher right beside UR Coach */}
      <div className="fixed right-[168px] bottom-5 z-40 sm:right-[188px]">
        <Button
          variant="outline"
          onClick={() => {
            setOpen((v) => {
              const next = !v;
              if (next) setAssistantOpen(false);
              return next;
            });
          }}
          aria-expanded={open}
          aria-label={open ? "Close Messages chat box" : "Open Messages chat box"}
          className="h-12 rounded-full border-ur-border bg-ur-surface px-4 text-ur-ink shadow-[0_10px_28px_rgba(23,37,31,0.18)] transition-transform hover:-translate-y-0.5 active:scale-95"
        >
          <MessageCircle className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
          <span className="hidden sm:inline">{t("chat.title")}</span>
          {unreadCount > 0 && (
            <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ur-emerald px-1 text-[10px] font-bold text-white">
              {unreadCount}
            </span>
          )}
        </Button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.aside
            aria-label="Messages chat box"
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.2, ease: UR_EASE }}
            className={cn(
              "fixed z-50 flex flex-col overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-[var(--ur-shadow-elevated)] transition-[width,height,inset] duration-200",
              expanded
                ? "inset-3 sm:inset-6 h-auto w-auto"
                : "right-4 bottom-20 h-[min(520px,calc(100vh-7rem))] w-[min(360px,calc(100vw-2rem))] sm:right-[188px]"
            )}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-ur-border bg-ur-forest px-4 py-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                {view !== "list" && (
                  <button
                    type="button"
                    onClick={() => setView("list")}
                    aria-label="Back to conversations"
                    className="rounded-lg p-1 hover:bg-white/15"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold">
                    {view === "chat"
                      ? activeConv?.displayTitle ?? t("chat.title")
                      : view === "new"
                        ? "New message"
                        : t("chat.title")}
                  </p>
                  {view === "chat" && activeConv?.presenceLabel && (
                    <p className="text-[10px] text-white/80">{activeConv.presenceLabel}</p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1">
                {view === "list" && (
                  <button
                    type="button"
                    onClick={openNewChat}
                    title="Start new conversation"
                    aria-label="Start new conversation"
                    className="rounded-lg p-1.5 hover:bg-white/15"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
                {view === "chat" && (
                  <>
                    <button
                      type="button"
                      onClick={() => void initiateDockCall("audio")}
                      title="Start audio call"
                      aria-label="Start audio call"
                      className="rounded-lg p-1.5 hover:bg-white/15"
                    >
                      <Phone className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void initiateDockCall("video")}
                      title="Start video call"
                      aria-label="Start video call"
                      className="rounded-lg p-1.5 hover:bg-white/15"
                    >
                      <Video className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  title={expanded ? "Restore chat" : "Expand chat"}
                  aria-label={expanded ? "Restore chat" : "Expand chat"}
                  className="rounded-lg p-1.5 hover:bg-white/15"
                >
                  {expanded ? (
                    <Minimize2 className="h-4 w-4" />
                  ) : (
                    <Maximize2 className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close chat box"
                  className="rounded-lg p-1.5 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {error && (
              <p className="border-b border-ur-rose/30 bg-ur-rose-bg px-3 py-2 text-[11px] text-[var(--ur-rose-text)]">
                {error}
              </p>
            )}

            {activeCall && (
              <div className="border-b border-ur-border p-2">
                <InChatCallPanel
                  call={activeCall}
                  isIncoming={false}
                  onAccept={async (id) => {
                    await fetch("/api/v1/messages/calls", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "accept", callId: id }),
                    });
                  }}
                  onDecline={async (id) => {
                    await fetch("/api/v1/messages/calls", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "decline", callId: id }),
                    });
                    setActiveCall(null);
                  }}
                  onEnd={async (id) => {
                    await fetch("/api/v1/messages/calls", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "end", callId: id }),
                    });
                    setActiveCall(null);
                    if (activeConv) void loadConversations(activeConv.id);
                  }}
                  onToggleRecordingConsent={async (id, consent) => {
                    await fetch("/api/v1/messages/calls", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "consent_recording", callId: id, consent }),
                    });
                  }}
                />
              </div>
            )}

            {/* Body */}
            {view === "list" && (
              <div className="flex flex-1 flex-col overflow-y-auto p-2">
                {conversations.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-xs text-ur-slate">
                    <MessageCircle className="h-8 w-8 text-ur-emerald-text/70" />
                    <p>No conversations yet. Start chatting with another UpwardRole member.</p>
                    <Button size="sm" onClick={openNewChat}>
                      <Plus className="h-3.5 w-3.5" /> New chat
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {conversations.map((c) => {
                      const cnt = c.unreadCount ?? (c.unread ? 1 : 0);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            setActiveConv(c);
                            setView("chat");
                            void loadConversations(c.id);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition-colors hover:bg-ur-canvas"
                        >
                          <span
                            className={cn(
                              "truncate text-ur-ink",
                              c.unread ? "font-bold" : "font-medium"
                            )}
                          >
                            {c.displayTitle}
                          </span>
                          {cnt > 0 && <Badge variant="emerald">{cnt}</Badge>}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="mt-auto border-t border-ur-border p-2 pt-2.5 text-center">
                  <Link
                    href="/messages"
                    onClick={() => setOpen(false)}
                    className="text-xs font-medium text-ur-emerald-text hover:underline"
                  >
                    Open full Messages inbox
                  </Link>
                </div>
              </div>
            )}

            {view === "new" && (
              <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
                {people.length === 0 ? (
                  <p className="py-8 text-center text-xs text-ur-slate">
                    No members available yet. Invite colleagues or visit Network.
                  </p>
                ) : (
                  people.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => startChatWith(p)}
                      className="flex w-full flex-col rounded-xl border border-ur-border bg-ur-canvas px-3 py-2 text-left transition-colors hover:border-ur-emerald/45"
                    >
                      <span className="text-xs font-semibold text-ur-ink">
                        {p.full_name || "UpwardRole member"}
                      </span>
                      <span className="truncate text-[11px] text-ur-slate">
                        {p.headline || "Member"}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}

            {view === "chat" && (
              <>
                <div className="flex-1 space-y-2 overflow-y-auto p-3">
                  {messages.length === 0 ? (
                    <p className="py-6 text-center text-xs text-ur-slate">
                      Say hello or share a file, photo, or video.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const mine = m.sender_user_id === currentUserId;
                      return (
                        <div
                          key={m.id}
                          className={cn(
                            "max-w-[84%] space-y-1 rounded-xl px-3 py-2 text-xs",
                            mine
                              ? "ml-auto bg-ur-forest text-white dark:text-[#08130e]"
                              : "border border-ur-border bg-ur-canvas text-ur-ink"
                          )}
                        >
                          {m.sticker_id && <StickerBadge stickerId={m.sticker_id} compact />}
                          {m.attachment_url && m.attachment_type === "image" && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={m.attachment_url}
                              alt={m.attachment_name ?? "Uploaded image"}
                              className="max-h-40 w-full rounded-lg object-cover"
                            />
                          )}
                          {m.attachment_url && m.attachment_type === "video" && (
                            <video
                              src={m.attachment_url}
                              controls
                              className="max-h-44 w-full rounded-lg"
                            />
                          )}
                          {m.attachment_url && m.attachment_type === "document" && (
                            <a
                              href={m.attachment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 underline"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {m.attachment_name ?? "Attachment"}
                            </a>
                          )}
                          {m.body && <p>{m.body}</p>}
                          <p className="text-[10px] opacity-70">
                            {new Date(m.created_at).toLocaleTimeString()}
                            {m.edited_at ? " · edited" : ""}
                          </p>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                {pendingAttachment && (
                  <div className="flex items-center justify-between border-t border-ur-border bg-ur-canvas px-3 py-1.5 text-[11px]">
                    <span className="truncate font-medium text-ur-ink">
                      Attached: {pendingAttachment.filename}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingAttachment(null)}
                      className="text-ur-slate hover:text-ur-rose"
                      aria-label="Remove attachment"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-1.5 border-t border-ur-border p-2.5"
                >
                  <label
                    title="Attach image, video, or PDF/DOCX"
                    className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-ur-border bg-ur-canvas text-ur-slate hover:border-ur-emerald/45 hover:text-ur-ink"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Paperclip className="h-4 w-4" />
                    )}
                    <input
                      type="file"
                      accept="image/*,video/*,.pdf,.docx"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </label>
                  <EmojiStickerPicker
                    onSelectEmoji={(emoji) => setDraft((d) => `${d}${emoji}`)}
                    onSelectGif={(gif) =>
                      setPendingAttachment({
                        url: gif.url,
                        mediaType: "image",
                        filename: gif.title,
                        isGif: true,
                        mediaSource: gif.source,
                      })
                    }
                    onSelectSticker={async (sticker) => {
                      if (!activeConv) return;
                      await fetch("/api/v1/messages", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "send_message",
                          conversationId: activeConv.id,
                          body: "",
                          stickerId: sticker.id,
                          messageType: "sticker",
                        }),
                      });
                      await loadConversations(activeConv.id);
                    }}
                  />
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onPaste={(e) => handleSafePaste(e, draft, setDraft, 4000)}
                    placeholder="Write a message..."
                    className="h-9 flex-1 rounded-lg border border-ur-border bg-ur-canvas px-2.5 text-xs text-ur-ink focus:border-ur-emerald focus:outline-none"
                  />
                  <Button
                    type="submit"
                    size="icon"
                    disabled={sending || (!draft.trim() && !pendingAttachment)}
                    aria-label="Send message"
                    className="h-9 w-9 shrink-0"
                  >
                    {sending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                  </Button>
                </form>
              </>
            )}
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
