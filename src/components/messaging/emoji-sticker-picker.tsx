"use client";

import * as React from "react";
import { Film, Search, Smile, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface GifSelection {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  source: "giphy" | "tenor";
}

export interface StickerItem {
  id: string;
  label: string;
  category: "Career" | "Reactions" | "Celebration";
  emoji: string;
  bg: string;
  fg: string;
}

export const STICKER_PACK: StickerItem[] = [
  { id: "ur-hired", label: "You got this!", category: "Career", emoji: "🚀", bg: "#174C3C", fg: "#C7E7A5" },
  { id: "ur-cv-ready", label: "CV ready", category: "Career", emoji: "📄", bg: "#2F8F6B", fg: "#FFFFFF" },
  { id: "ur-interview", label: "Good luck!", category: "Career", emoji: "🎤", bg: "#17251F", fg: "#C7E7A5" },
  { id: "ur-coffee", label: "Coffee chat?", category: "Career", emoji: "☕", bg: "#D99A35", fg: "#17251F" },
  { id: "ur-congrats", label: "Congrats!", category: "Celebration", emoji: "🎉", bg: "#174C3C", fg: "#FFFFFF" },
  { id: "ur-star", label: "Star work", category: "Celebration", emoji: "⭐", bg: "#C7E7A5", fg: "#17251F" },
  { id: "ur-trophy", label: "Well earned", category: "Celebration", emoji: "🏆", bg: "#174C3C", fg: "#C7E7A5" },
  { id: "ur-clap", label: "Bravo!", category: "Celebration", emoji: "👏", bg: "#2F8F6B", fg: "#FFFFFF" },
  { id: "ur-thumbs", label: "Sounds great", category: "Reactions", emoji: "👍", bg: "#E3E9E4", fg: "#17251F" },
  { id: "ur-thanks", label: "Thank you!", category: "Reactions", emoji: "🙏", bg: "#174C3C", fg: "#FFFFFF" },
  { id: "ur-fire", label: "Impressive", category: "Reactions", emoji: "🔥", bg: "#C65C5C", fg: "#FFFFFF" },
  { id: "ur-idea", label: "Great idea", category: "Reactions", emoji: "💡", bg: "#D99A35", fg: "#FFFFFF" },
];

export function StickerBadge({
  stickerId,
  compact = false,
}: {
  stickerId: string;
  compact?: boolean;
}) {
  const sticker = STICKER_PACK.find((s) => s.id === stickerId);
  if (!sticker) return null;
  return (
    <span
      role="img"
      aria-label={`Sticker: ${sticker.label}`}
      style={{ backgroundColor: sticker.bg, color: sticker.fg }}
      className={cn(
        "inline-flex flex-col items-center justify-center rounded-2xl font-display font-bold shadow-xs",
        compact ? "px-3 py-2 text-xs" : "min-w-[116px] px-4 py-3 text-sm"
      )}
    >
      <span className={compact ? "text-xl leading-none" : "text-3xl leading-none"}>
        {sticker.emoji}
      </span>
      <span className="mt-1 tracking-tight">{sticker.label}</span>
    </span>
  );
}

const EMOJI_LIBRARY: Array<{ char: string; name: string }> = [
  { char: "😀", name: "grin smile happy" },
  { char: "😊", name: "smile warm happy" },
  { char: "😂", name: "laugh joy" },
  { char: "🥰", name: "love heart smile" },
  { char: "😎", name: "cool confident" },
  { char: "🤩", name: "excited star" },
  { char: "🙏", name: "thanks please grateful" },
  { char: "👍", name: "thumbs up yes ok" },
  { char: "👎", name: "thumbs down no" },
  { char: "👏", name: "clap applause bravo" },
  { char: "🙌", name: "celebrate hooray" },
  { char: "🤝", name: "handshake deal partner" },
  { char: "💪", name: "strong effort muscle" },
  { char: "🎉", name: "party celebrate congrats" },
  { char: "🚀", name: "rocket launch career growth" },
  { char: "⭐", name: "star favourite" },
  { char: "🔥", name: "fire great hot" },
  { char: "💡", name: "idea tip light" },
  { char: "🎯", name: "target goal match" },
  { char: "📄", name: "cv resume document" },
  { char: "💼", name: "briefcase job work" },
  { char: "📅", name: "calendar schedule meeting" },
  { char: "📞", name: "phone call" },
  { char: "🎥", name: "video camera interview" },
  { char: "☕", name: "coffee chat break" },
  { char: "❤️", name: "heart love" },
  { char: "💚", name: "green heart upwardrole" },
  { char: "✅", name: "check done verified" },
  { char: "✨", name: "sparkles ai magic" },
  { char: "💬", name: "chat message talk" },
  { char: "👀", name: "eyes looking review" },
  { char: "🤔", name: "thinking question" },
];

const RECENTS_KEY = "upwardrole-recent-emojis";

export function EmojiStickerPicker({
  onSelectEmoji,
  onSelectSticker,
  onSelectGif,
  allowStickers = true,
  allowGifs = true,
  buttonClassName,
}: {
  onSelectEmoji: (emoji: string) => void;
  onSelectSticker?: (sticker: StickerItem) => void;
  onSelectGif?: (gif: GifSelection) => void;
  allowStickers?: boolean;
  allowGifs?: boolean;
  buttonClassName?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [tab, setTab] = React.useState<"emoji" | "stickers" | "gifs">("emoji");
  const [query, setQuery] = React.useState("");
  const [recents, setRecents] = React.useState<string[]>([]);
  const [previewSticker, setPreviewSticker] = React.useState<StickerItem | null>(null);
  const [gifs, setGifs] = React.useState<GifSelection[]>([]);
  const [gifConfigured, setGifConfigured] = React.useState<boolean | null>(null);
  const [gifMessage, setGifMessage] = React.useState<string | null>(null);
  const [gifLoading, setGifLoading] = React.useState(false);
  const [previewGif, setPreviewGif] = React.useState<GifSelection | null>(null);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open || tab !== "gifs" || !onSelectGif) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setGifLoading(true);
      try {
        const res = await fetch(`/api/v1/media/gifs?q=${encodeURIComponent(query.trim())}`);
        if (!cancelled && res.ok) {
          const json = await res.json();
          setGifConfigured(Boolean(json.data.configured));
          setGifMessage(json.data.message ?? json.data.error ?? null);
          setGifs(json.data.gifs ?? []);
        }
      } catch {
        if (!cancelled) setGifMessage("Could not reach GIF search right now.");
      } finally {
        if (!cancelled) setGifLoading(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, tab, query, onSelectGif]);

  React.useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(RECENTS_KEY) || "[]");
      if (Array.isArray(saved)) setRecents(saved.slice(0, 8));
    } catch {
      // Ignore
    }
  }, []);

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  function pickEmoji(char: string) {
    onSelectEmoji(char);
    const next = [char, ...recents.filter((c) => c !== char)].slice(0, 8);
    setRecents(next);
    try {
      window.localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }

  const q = query.trim().toLowerCase();
  const filteredEmojis = q
    ? EMOJI_LIBRARY.filter((e) => e.name.includes(q) || e.char === q)
    : EMOJI_LIBRARY;
  const filteredStickers = q
    ? STICKER_PACK.filter(
        (s) => s.label.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)
      )
    : STICKER_PACK;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open emoji and sticker picker"
        aria-expanded={open}
        title="Emojis & stickers"
        className={cn(
          "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-ur-border bg-ur-canvas text-ur-slate transition-colors hover:border-ur-emerald/45 hover:text-ur-ink",
          buttonClassName
        )}
      >
        <Smile className="h-4 w-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Emoji and sticker picker"
          className="fixed bottom-16 left-3 z-[90] w-[min(320px,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-[var(--ur-shadow-elevated)] sm:absolute sm:right-auto sm:bottom-11 sm:left-0 sm:w-[320px]"
        >
          <div className="flex items-center justify-between border-b border-ur-border px-2.5 py-2">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setTab("emoji")}
                className={cn(
                  "rounded-lg px-2.5 py-1 text-xs font-semibold",
                  tab === "emoji"
                    ? "bg-ur-forest text-white dark:text-[#08130e]"
                    : "text-ur-slate hover:text-ur-ink"
                )}
              >
                Emojis
              </button>
              {allowStickers && onSelectSticker && (
                <button
                  type="button"
                  onClick={() => setTab("stickers")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold",
                    tab === "stickers"
                      ? "bg-ur-forest text-white dark:text-[#08130e]"
                      : "text-ur-slate hover:text-ur-ink"
                  )}
                >
                  <Sparkles className="h-3 w-3" /> Stickers
                </button>
              )}
              {allowGifs && onSelectGif && (
                <button
                  type="button"
                  onClick={() => setTab("gifs")}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold",
                    tab === "gifs"
                      ? "bg-ur-forest text-white dark:text-[#08130e]"
                      : "text-ur-slate hover:text-ur-ink"
                  )}
                >
                  <Film className="h-3 w-3" /> GIFs
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close picker"
              className="rounded p-1 text-ur-slate hover:text-ur-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="border-b border-ur-border p-2">
            <label className="flex items-center gap-1.5 rounded-lg border border-ur-border bg-ur-canvas px-2 py-1">
              <Search className="h-3.5 w-3.5 text-ur-slate" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tab === "emoji" ? "Search emojis..." : "Search stickers..."}
                className="w-full bg-transparent text-xs text-ur-ink focus:outline-none"
              />
            </label>
          </div>

          {tab === "emoji" ? (
            <div className="max-h-56 overflow-y-auto p-2.5">
              {recents.length > 0 && !q && (
                <div className="mb-2">
                  <p className="mb-1 text-[10px] font-semibold tracking-wider text-ur-slate uppercase">
                    Recently used
                  </p>
                  <div className="grid grid-cols-8 gap-1">
                    {recents.map((char) => (
                      <button
                        key={`r-${char}`}
                        type="button"
                        onClick={() => pickEmoji(char)}
                        className="rounded-lg p-1 text-lg hover:bg-ur-canvas"
                      >
                        {char}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-8 gap-1">
                {filteredEmojis.map((e) => (
                  <button
                    key={e.char}
                    type="button"
                    aria-label={e.name}
                    onClick={() => pickEmoji(e.char)}
                    className="rounded-lg p-1 text-lg transition-transform hover:scale-110 hover:bg-ur-canvas"
                  >
                    {e.char}
                  </button>
                ))}
              </div>
            </div>
          ) : tab === "gifs" ? (
            <div className="max-h-60 overflow-y-auto p-2.5">
              {previewGif ? (
                <div className="flex flex-col items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewGif.previewUrl}
                    alt={previewGif.title}
                    className="max-h-36 rounded-xl object-contain"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewGif(null)}
                      className="rounded-lg border border-ur-border px-3 py-1 text-xs font-medium text-ur-slate"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectGif?.(previewGif);
                        setPreviewGif(null);
                        setOpen(false);
                      }}
                      className="rounded-lg bg-ur-forest px-3 py-1 text-xs font-semibold text-white dark:text-[#08130e]"
                    >
                      Insert GIF
                    </button>
                  </div>
                </div>
              ) : gifLoading ? (
                <p className="py-8 text-center text-xs text-ur-slate">Searching GIFs &amp; memes...</p>
              ) : gifConfigured === false ? (
                <p className="rounded-xl bg-ur-canvas p-3 text-center text-[11px] leading-relaxed text-ur-slate">
                  {gifMessage ||
                    "GIF search requires GIPHY_API_KEY or TENOR_API_KEY. Upload meme images directly using the paperclip icon."}
                </p>
              ) : gifs.length === 0 ? (
                <p className="py-8 text-center text-xs text-ur-slate">
                  {gifMessage || "No GIFs matched your search."}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {gifs.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setPreviewGif(g)}
                      className="overflow-hidden rounded-lg border border-ur-border bg-ur-canvas hover:border-ur-emerald/50"
                      aria-label={`Preview GIF: ${g.title}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g.previewUrl} alt={g.title} className="h-20 w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="max-h-60 overflow-y-auto p-2.5">
              {previewSticker ? (
                <div className="flex flex-col items-center gap-3 py-2">
                  <StickerBadge stickerId={previewSticker.id} />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewSticker(null)}
                      className="rounded-lg border border-ur-border px-3 py-1.5 text-xs font-medium text-ur-slate"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSticker?.(previewSticker);
                        setPreviewSticker(null);
                        setOpen(false);
                      }}
                      className="rounded-lg bg-ur-forest px-3 py-1.5 text-xs font-semibold text-white dark:text-[#08130e]"
                    >
                      Send sticker
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {filteredStickers.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPreviewSticker(s)}
                      className="flex flex-col items-center rounded-xl border border-ur-border bg-ur-canvas p-2 transition-colors hover:border-ur-emerald/45"
                    >
                      <StickerBadge stickerId={s.id} compact />
                      <span className="mt-1 text-[10px] text-ur-slate">{s.category}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
