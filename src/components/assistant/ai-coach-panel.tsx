"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, MessageSquarePlus, PanelRightClose, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UR_EASE } from "@/components/motion/motion-primitives";
import { useUiStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";

const SCOPE_LABELS: Record<string, string> = {
  global: "Workspace context",
  career_profile: "Career Profile",
  job_match: "Job Match",
  resume_studio: "Resume Studio",
  interview_coach: "Interview Coach",
};

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

function CoachBody({ onClose }: { onClose: () => void }) {
  const scope = useUiStore((s) => s.assistantContext);
  const [conversationId, setConversationId] = React.useState<string | null>(null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [draft, setDraft] = React.useState("");
  const [streaming, setStreaming] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  React.useEffect(() => {
    let active = true;
    async function loadLatest() {
      try {
        const res = await fetch("/api/v1/assistant/conversations");
        if (!res.ok) return;
        const json = await res.json();
        const latest = json.data?.conversations?.[0];
        if (!latest || !active) return;

        const msgRes = await fetch(`/api/v1/assistant/conversations/${latest.id}`);
        if (!msgRes.ok || !active) return;
        const msgJson = await msgRes.json();
        setConversationId(latest.id);
        setMessages(
          (msgJson.data?.messages ?? [])
            .filter((m: { role: string }) => m.role === "user" || m.role === "assistant")
            .map((m: { id: string; role: "user" | "assistant"; content: string }) => ({
              id: m.id,
              role: m.role,
              content: m.content,
            }))
        );
      } catch {
        // Silent — user may be offline or unauthenticated
      }
    }
    loadLatest();
    return () => {
      active = false;
    };
  }, []);

  async function startNewConversation() {
    setError(null);
    setConversationId(null);
    setMessages([]);
  }

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || streaming) return;
    setError(null);
    setDraft("");
    setStreaming(true);

    const tempUserId = `u-${Date.now()}`;
    const tempAssistantId = `a-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: "user", content: trimmed },
      { id: tempAssistantId, role: "assistant", content: "" },
    ]);

    try {
      let activeConvId = conversationId;
      if (!activeConvId) {
        const convRes = await fetch("/api/v1/assistant/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: trimmed.slice(0, 60),
            contextScope: scope,
          }),
        });
        const convJson = await convRes.json();
        if (!convRes.ok) {
          throw new Error(convJson?.error?.message ?? "Could not start chat.");
        }
        activeConvId = convJson.data.conversation.id as string;
        setConversationId(activeConvId);
      }

      const res = await fetch(
        `/api/v1/assistant/conversations/${activeConvId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed, contextScope: scope }),
        }
      );

      if (!res.ok || !res.body) {
        throw new Error("Could not reach UR Coach. Please try again.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const chunk of lines) {
          const line = chunk.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const parsed = JSON.parse(payload) as { delta?: string; error?: string };
            if (parsed.error) {
              setError(parsed.error);
            } else if (parsed.delta) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? { ...m, content: m.content + parsed.delta }
                    : m
                )
              );
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
      setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId || m.content.length > 0));
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="flex h-full flex-col bg-ur-surface transition-colors duration-200">
      <div className="flex items-center justify-between border-b border-ur-border px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-sm font-semibold leading-none text-ur-ink">
              UR Coach
            </p>
            <p className="mt-1 text-xs text-ur-slate">
              {SCOPE_LABELS[scope] ?? "Workspace context"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={startNewConversation}
            title="New conversation"
            aria-label="Start new conversation"
            className="h-8 w-8 text-ur-slate hover:text-ur-ink"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Collapse UR Coach"
            className="h-8 w-8 text-ur-slate hover:text-ur-ink"
          >
            <PanelRightClose className="hidden h-4 w-4 lg:block" aria-hidden="true" />
            <X className="h-4 w-4 lg:hidden" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <>
            <div className="rounded-xl border border-ur-border bg-ur-canvas p-3.5">
              <Badge variant="emerald" className="mb-2">
                Suggestions only
              </Badge>
              <p className="text-sm leading-relaxed text-ur-ink">
                Ask me to clarify a job requirement, surface transferable experience,
                or refine a section. I will never silently overwrite your saved work.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-ur-slate">Try asking</p>
              {[
                "Which skills in my profile transfer well to a new industry?",
                "How do I make my CV summary clearer without adding metrics?",
                "Give me a STAR hint for a behavioural interview question",
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="w-full rounded-[10px] border border-ur-border bg-ur-surface px-3 py-2.5 text-left text-xs text-ur-ink transition-all duration-150 hover:border-ur-emerald/50 hover:bg-ur-canvas"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </>
        ) : (
          <AnimatePresence initial={false}>
            {messages.map((m) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: UR_EASE }}
                className={cn(
                  "rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap",
                  m.role === "user"
                    ? "ml-6 bg-ur-forest text-white dark:text-[#08130e] dark:font-medium"
                    : "mr-2 border border-ur-border bg-ur-canvas text-ur-ink"
                )}
              >
                {m.content || (
                  <span className="inline-flex items-center gap-1.5 text-ur-slate">
                    <span className="flex gap-1" aria-hidden="true">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ur-emerald [animation-delay:-0.2s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ur-emerald [animation-delay:-0.1s]" />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ur-emerald" />
                    </span>
                    Thinking...
                  </span>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-ur-rose/30 bg-ur-rose-bg px-3 py-2 text-xs text-[var(--ur-rose-text)]"
          >
            {error}
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(draft);
        }}
        className="border-t border-ur-border p-3"
      >
        <div className="flex items-end gap-2">
          <label htmlFor="ai-coach-input" className="sr-only">
            Ask UR Coach
          </label>
          <textarea
            id="ai-coach-input"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage(draft);
              }
            }}
            placeholder="Ask about your profile, match, or CV..."
            className="min-h-[44px] flex-1 resize-none rounded-[10px] border border-ur-border bg-ur-canvas px-3 py-2 text-sm text-ur-ink placeholder:text-ur-slate focus:border-ur-emerald focus:bg-ur-surface focus:outline-none"
          />
          <Button
            type="submit"
            size="icon"
            disabled={!draft.trim() || streaming}
            aria-label="Send message to UR Coach"
            className="h-10 w-10 shrink-0"
          >
            {streaming ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function AiCoachPanel() {
  const assistantOpen = useUiStore((s) => s.assistantOpen);
  const setAssistantOpen = useUiStore((s) => s.setAssistantOpen);
  const toggleAssistant = useUiStore((s) => s.toggleAssistant);

  React.useEffect(() => {
    if (!assistantOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAssistantOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [assistantOpen, setAssistantOpen]);

  return (
    <>
      {/* Always-visible fixed floating launcher button (stays static while scrolling) */}
      <div className="fixed right-5 bottom-5 z-40" data-tour="ai-coach-launcher">
        <Button
          onClick={toggleAssistant}
          aria-expanded={assistantOpen}
          aria-label={assistantOpen ? "Close UR Coach" : "Open UR Coach"}
          className="h-12 rounded-full px-5 shadow-[0_12px_32px_rgba(23,76,60,0.28)] transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
        >
          {assistantOpen ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Close Coach</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>UR Coach</span>
            </>
          )}
        </Button>
      </div>

      {/* Desktop fixed floating chat panel (stays pinned in place while scrolling) */}
      <AnimatePresence>
        {assistantOpen && (
          <motion.aside
            aria-label="Contextual UR Coach"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.22, ease: UR_EASE }}
            className="fixed right-5 bottom-20 z-50 hidden h-[min(600px,calc(100vh-7rem))] w-[368px] overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-[var(--ur-shadow-elevated)] lg:flex lg:flex-col"
          >
            <CoachBody onClose={() => setAssistantOpen(false)} />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile full-screen floating sheet */}
      <AnimatePresence>
        {assistantOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="UR Coach"
            initial={{ opacity: 0, y: "100%" }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: "100%" }}
            transition={{ duration: 0.25, ease: UR_EASE }}
            className="fixed inset-0 z-50 flex flex-col bg-ur-surface lg:hidden"
          >
            <CoachBody onClose={() => setAssistantOpen(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
