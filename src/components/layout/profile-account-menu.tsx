"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Crown,
  LogOut,
  UserRound,
} from "lucide-react";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { MembershipBadge } from "@/components/membership/membership-badge";
import { PROFILE_SETTINGS_LINKS } from "@/components/layout/nav-config";
import { UR_EASE } from "@/components/motion/motion-primitives";
import { createClient } from "@/lib/supabase/client";
import type { PlanTier } from "@/types/domain";
import { cn } from "@/lib/utils";

export interface ProfileMenuUser {
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  planTier?: PlanTier;
  isAdmin?: boolean;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || "UR";
}

export function ProfileAccountMenu({
  user,
  liveAvatarUrl,
}: {
  user?: ProfileMenuUser;
  liveAvatarUrl?: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      setOpen(false);
      router.push("/login");
      router.refresh();
    }
  }

  const avatarUrl = liveAvatarUrl !== undefined ? liveAvatarUrl : user?.avatarUrl;
  const displayName = user?.fullName || user?.email || "UpwardRole member";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Open account and settings menu"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border border-ur-border bg-ur-canvas p-0.5 pr-2 transition-colors hover:border-ur-emerald/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ur-emerald",
          open && "border-ur-emerald/60 bg-ur-surface"
        )}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--ur-accent-bg)] font-display text-xs font-semibold text-[var(--ur-accent-fg)]">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
          ) : (
            getInitials(user?.fullName ?? "", user?.email ?? "")
          )}
        </span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-ur-slate transition-transform duration-150",
            open && "rotate-180"
          )}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Account and Settings"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: UR_EASE }}
            className="absolute right-0 z-50 mt-2 w-[276px] overflow-hidden rounded-2xl border border-ur-border bg-ur-surface shadow-[var(--ur-shadow-elevated)]"
          >
            {/* User Identity Header */}
            <div className="flex items-center gap-3 border-b border-ur-border bg-ur-canvas/60 px-4 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--ur-accent-bg)] font-display text-sm font-semibold text-[var(--ur-accent-fg)]">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  getInitials(user?.fullName ?? "", user?.email ?? "")
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-xs font-semibold text-ur-ink">{displayName}</p>
                  {user?.planTier && (
                    <MembershipBadge tier={user.planTier} className="px-1.5 py-0 text-[9px]" />
                  )}
                </div>
                <p className="truncate text-[11px] text-ur-slate">{user?.email}</p>
              </div>
            </div>

            {/* Profile & Language */}
            <div className="space-y-1 border-b border-ur-border p-2">
              <Link
                role="menuitem"
                href="/career-profile"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ur-ink transition-colors hover:bg-ur-canvas"
              >
                <UserRound className="h-4 w-4 text-ur-emerald-text" aria-hidden="true" />
                View Career Profile
              </Link>
              <div className="flex items-center justify-between rounded-xl px-3 py-1.5">
                <span className="text-xs font-medium text-ur-slate">Language</span>
                <LanguageSwitcher className="h-7 border-ur-border/80 bg-ur-canvas px-1.5 text-[11px]" />
              </div>
            </div>

            {/* Settings Categories */}
            <div className="max-h-[260px] space-y-0.5 overflow-y-auto p-2">
              <p className="px-3 pt-1 pb-1 text-[10px] font-semibold tracking-wider text-ur-slate uppercase">
                Settings
              </p>
              {PROFILE_SETTINGS_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    role="menuitem"
                    href={item.href}
                    onClick={() => setOpen(false)}
                    data-tour={item.tourId}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-xs font-medium text-ur-slate transition-colors hover:bg-ur-canvas hover:text-ur-ink"
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}

              {user?.isAdmin && (
                <Link
                  role="menuitem"
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="mt-1 flex items-center gap-2.5 rounded-xl bg-[var(--ur-accent-bg)] px-3 py-2 text-xs font-semibold text-[var(--ur-accent-fg)] transition-opacity hover:opacity-90"
                >
                  <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Admin Workspace</span>
                </Link>
              )}
            </div>

            {/* Sign out */}
            <div className="border-t border-ur-border p-2">
              <button
                type="button"
                role="menuitem"
                disabled={signingOut}
                onClick={handleSignOut}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--ur-rose-text)] transition-colors hover:bg-ur-rose-bg"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {signingOut ? "Signing out..." : "Sign out"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
