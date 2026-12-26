"use client";

import * as React from "react";
import Link from "next/link";
import { Briefcase, Building2, FileText, HelpCircle, Search, UserRound, X } from "lucide-react";

interface SearchResults {
  jobs: Array<{ id: string; job_title: string; company_name: string; location: string }>;
  people: Array<{ id: string; full_name: string; headline: string | null }>;
  posts: Array<{ id: string; title: string; post_type: string }>;
  companies: Array<{ id: string; name: string; industry: string | null }>;
  help: Array<{ title: string; href: string; category: string }>;
}

/**
 * Static inline search bar positioned in the top-left of the authenticated header.
 * Never opens a full-screen dimmed modal popup — results anchor cleanly underneath
 * the input strictly while the search bar is active/focused.
 */
export function GlobalSearchTrigger() {
  const [focused, setFocused] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<SearchResults | null>(null);
  const [recent, setRecent] = React.useState<string[]>([]);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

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
        inputRef.current?.focus();
        setFocused(true);
      } else if (e.key === "Escape") {
        setFocused(false);
        inputRef.current?.blur();
      }
    }

    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    }

    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  React.useEffect(() => {
    if (!focused) return;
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
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [q, focused]);

  const hasResults =
    (results?.jobs?.length ?? 0) > 0 ||
    (results?.people?.length ?? 0) > 0 ||
    (results?.posts?.length ?? 0) > 0 ||
    (results?.companies?.length ?? 0) > 0 ||
    (results?.help?.length ?? 0) > 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div
        className={`flex h-9 items-center gap-2 rounded-xl border bg-ur-canvas px-3 transition-colors ${
          focused ? "border-ur-emerald bg-ur-surface ring-2 ring-ur-emerald/20" : "border-ur-border hover:border-ur-emerald/45"
        }`}
      >
        <Search className="h-3.5 w-3.5 shrink-0 text-ur-slate" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={q}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            setQ(e.target.value);
            if (!focused) setFocused(true);
          }}
          aria-label="Search UpwardRole"
          placeholder="Search jobs, people, companies, posts, help..."
          className="min-w-0 flex-1 bg-transparent text-xs text-ur-ink placeholder:text-ur-slate focus:outline-none"
        />
        {q ? (
          <button
            type="button"
            onClick={() => {
              setQ("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="rounded p-0.5 text-ur-slate hover:text-ur-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd className="hidden rounded border border-ur-border bg-ur-surface px-1.5 py-0.5 text-[10px] text-ur-slate sm:inline">
            Ctrl+K
          </kbd>
        )}
      </div>

      {/* Inline anchored results dropdown — NO full-screen dimmed popup */}
      {focused && (
        <div
          role="listbox"
          aria-label="Search results"
          className="absolute top-11 left-0 z-50 max-h-[65vh] w-full min-w-[300px] space-y-3 overflow-y-auto rounded-2xl border border-ur-border bg-ur-surface p-3 text-xs shadow-[var(--ur-shadow-elevated)] sm:min-w-[420px]"
        >
          {!q.trim() && recent.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold tracking-wider text-ur-slate uppercase">
                  Recent searches
                </p>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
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
                    onMouseDown={(e) => e.preventDefault()}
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
              <p className="text-[10px] font-semibold tracking-wider text-ur-slate uppercase">Jobs</p>
              {results.jobs.map((j) => (
                <Link
                  key={j.id}
                  href="/jobs"
                  onClick={() => setFocused(false)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ur-canvas"
                >
                  <Briefcase className="h-3.5 w-3.5 shrink-0 text-ur-emerald-text" />
                  <span className="truncate font-medium text-ur-ink">{j.job_title}</span>
                  <span className="truncate text-ur-slate">· {j.company_name}</span>
                </Link>
              ))}
            </div>
          )}

          {results?.people && results.people.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-wider text-ur-slate uppercase">People</p>
              {results.people.map((p) => (
                <Link
                  key={p.id}
                  href="/network"
                  onClick={() => setFocused(false)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ur-canvas"
                >
                  <UserRound className="h-3.5 w-3.5 shrink-0 text-ur-emerald-text" />
                  <span className="truncate font-medium text-ur-ink">{p.full_name}</span>
                  {p.headline && <span className="truncate text-ur-slate">· {p.headline}</span>}
                </Link>
              ))}
            </div>
          )}

          {results?.posts && results.posts.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-wider text-ur-slate uppercase">Community Posts</p>
              {results.posts.map((p) => (
                <Link
                  key={p.id}
                  href="/community"
                  onClick={() => setFocused(false)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ur-canvas"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-ur-emerald-text" />
                  <span className="truncate font-medium text-ur-ink">{p.title}</span>
                </Link>
              ))}
            </div>
          )}

          {results?.companies && results.companies.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-wider text-ur-slate uppercase">Companies</p>
              {results.companies.map((c) => (
                <Link
                  key={c.id}
                  href="/jobs"
                  onClick={() => setFocused(false)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ur-canvas"
                >
                  <Building2 className="h-3.5 w-3.5 shrink-0 text-ur-emerald-text" />
                  <span className="truncate font-medium text-ur-ink">{c.name}</span>
                </Link>
              ))}
            </div>
          )}

          {results?.help && results.help.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-semibold tracking-wider text-ur-slate uppercase">Help &amp; Guides</p>
              {results.help.map((h) => (
                <Link
                  key={h.title}
                  href={h.href}
                  onClick={() => setFocused(false)}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ur-canvas"
                >
                  <HelpCircle className="h-3.5 w-3.5 shrink-0 text-ur-emerald-text" />
                  <span className="truncate font-medium text-ur-ink">{h.title}</span>
                </Link>
              ))}
            </div>
          )}

          {q.trim() && results && !hasResults && (
            <p className="py-3 text-center text-ur-slate">No results found for &ldquo;{q.trim()}&rdquo;.</p>
          )}
        </div>
      )}
    </div>
  );
}
