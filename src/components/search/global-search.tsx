"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Briefcase, Building2, FileText, HelpCircle, Search, UserRound, X } from "lucide-react";
import { UR_EASE } from "@/components/motion/motion-primitives";

interface SearchResults {
  jobs: Array<{ id: string; job_title: string; company_name: string; location: string }>;
  people: Array<{ id: string; full_name: string; headline: string | null }>;
  posts: Array<{ id: string; title: string; post_type: string }>;
  companies: Array<{ id: string; name: string; industry: string | null }>;
  help: Array<{ title: string; href: string; category: string }>;
}

export function GlobalSearchTrigger() {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<SearchResults | null>(null);
  const [recent, setRecent] = React.useState<string[]>([]);
  const inputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      // Focus once on open; never re-steal or remount while typing
      const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
      return () => window.cancelAnimationFrame(frame);
    }
  }, [open]);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("upwardrole-recent-searches");
      if (saved) setRecent(JSON.parse(saved) as string[]);
    } catch {
      // Ignore
    }
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const query = q.trim();
        const res = await fetch(`/api/v1/search?q=${encodeURIComponent(query)}`);
        if (!cancelled && res.ok) {
          const json = await res.json();
          setResults(json.data);
          if (query.length >= 3) {
            setRecent((prev) => {
              if (prev[0] === query) return prev;
              const next = [query, ...prev.filter((r) => r !== query)].slice(0, 5);
              try {
                window.localStorage.setItem("upwardrole-recent-searches", JSON.stringify(next));
              } catch {
                // Ignore
              }
              return next;
            });
          }
        }
      } catch {
        // Silent
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [q, open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-2 rounded-lg border border-ur-border bg-ur-canvas px-3 text-xs text-ur-slate transition-colors hover:border-ur-emerald/45 hover:text-ur-ink"
      >
        <Search className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Search UpwardRole...</span>
        <kbd className="hidden rounded border border-ur-border bg-ur-surface px-1 py-0.5 text-[10px] sm:inline">
          Ctrl+K
        </kbd>
      </button>

      <AnimatePresence>
        {open && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Universal Search"
            className="fixed inset-0 z-[85] flex items-start justify-center p-4 pt-20"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-xs"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: UR_EASE }}
              className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-2xl"
            >
              <div className="flex items-center gap-2 border-b border-ur-border px-4 py-3">
                <Search className="h-4 w-4 text-ur-slate" aria-hidden="true" />
                <input
                  ref={inputRef}
                  type="text"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search jobs, people, companies, posts, or help..."
                  className="flex-1 bg-transparent text-sm text-ur-ink placeholder:text-ur-slate focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close search"
                  className="rounded-lg p-1 text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="max-h-[60vh] space-y-4 overflow-y-auto p-4 text-xs">
                {!q.trim() && recent.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-ur-slate uppercase">Recent searches</p>
                      <button
                        type="button"
                        onClick={() => {
                          setRecent([]);
                          window.localStorage.removeItem("upwardrole-recent-searches");
                        }}
                        className="text-[11px] text-ur-emerald-text hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recent.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setQ(r)}
                          className="rounded-full border border-ur-border bg-ur-canvas px-2.5 py-1 text-ur-ink hover:border-ur-emerald/40"
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {results?.jobs && results.jobs.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-ur-slate uppercase">Jobs</p>
                    {results.jobs.map((j) => (
                      <Link
                        key={j.id}
                        href="/jobs"
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-ur-canvas"
                      >
                        <Briefcase className="h-3.5 w-3.5 text-ur-emerald-text" />
                        <span className="font-medium text-ur-ink">{j.job_title}</span>
                        <span className="text-ur-slate">· {j.company_name}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {results?.people && results.people.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-ur-slate uppercase">People</p>
                    {results.people.map((p) => (
                      <Link
                        key={p.id}
                        href="/network"
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-ur-canvas"
                      >
                        <UserRound className="h-3.5 w-3.5 text-ur-emerald-text" />
                        <span className="font-medium text-ur-ink">{p.full_name}</span>
                        {p.headline && <span className="truncate text-ur-slate">· {p.headline}</span>}
                      </Link>
                    ))}
                  </div>
                )}

                {results?.posts && results.posts.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-ur-slate uppercase">Community Posts</p>
                    {results.posts.map((p) => (
                      <Link
                        key={p.id}
                        href="/community"
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-ur-canvas"
                      >
                        <FileText className="h-3.5 w-3.5 text-ur-emerald-text" />
                        <span className="truncate font-medium text-ur-ink">{p.title}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {results?.companies && results.companies.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-ur-slate uppercase">Companies</p>
                    {results.companies.map((c) => (
                      <Link
                        key={c.id}
                        href="/jobs"
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-ur-canvas"
                      >
                        <Building2 className="h-3.5 w-3.5 text-ur-emerald-text" />
                        <span className="font-medium text-ur-ink">{c.name}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {results?.help && results.help.length > 0 && (
                  <div className="space-y-1">
                    <p className="font-semibold text-ur-slate uppercase">Help &amp; Guides</p>
                    {results.help.map((h) => (
                      <Link
                        key={h.title}
                        href={h.href}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 hover:bg-ur-canvas"
                      >
                        <HelpCircle className="h-3.5 w-3.5 text-ur-emerald-text" />
                        <span className="font-medium text-ur-ink">{h.title}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
