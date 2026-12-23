"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { PRIMARY_NAV, SECONDARY_NAV } from "@/components/layout/nav-config";
import { AiCoachPanel } from "@/components/assistant/ai-coach-panel";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { UR_EASE } from "@/components/motion/motion-primitives";
import { useUiStore } from "@/lib/stores/ui-store";
import { cn } from "@/lib/utils";

export interface ShellUser {
  fullName: string;
  email: string;
  regionLabel: string;
  planLabel: string;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || "UR";
}

function SidebarContent({
  user,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: {
  user?: ShellUser;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const displayName = user?.fullName || user?.email || "UpwardRole member";
  const metaLine = user
    ? `${user.regionLabel} · ${user.planLabel}`
    : "UK (en-GB) · Free";

  return (
    <div className="flex h-full flex-col bg-ur-surface px-2.5 py-3 transition-colors duration-200">
      <div
        className={cn(
          "flex shrink-0 items-center pb-3",
          collapsed ? "justify-center" : "justify-between px-1.5"
        )}
      >
        <Link href="/overview" onClick={onNavigate} aria-label="UpwardRole home">
          <BrandLogo compact={collapsed} />
        </Link>
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="hidden rounded-lg p-1.5 text-ur-slate transition-colors hover:bg-ur-surface-muted hover:text-ur-ink md:inline-flex"
          >
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {onToggleCollapse && collapsed && (
        <div className="mb-2 flex shrink-0 justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            title="Expand sidebar"
            className="rounded-lg p-1.5 text-ur-slate transition-colors hover:bg-ur-surface-muted hover:text-ur-ink"
          >
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="shrink-0 px-0.5 pb-3">
        <Button
          asChild
          size={collapsed ? "icon" : "sm"}
          className={cn(
            "w-full justify-center",
            collapsed ? "mx-auto h-9 w-9" : "h-9 text-xs font-semibold"
          )}
        >
          <Link href="/applications/new" onClick={onNavigate} title="New application">
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>New application</span>}
          </Link>
        </Button>
      </div>

      <nav
        aria-label="Primary navigation"
        className="ur-scrollbar min-h-0 flex-1 space-y-0.5 overflow-y-auto px-0.5"
      >
        {PRIMARY_NAV.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              className={cn(
                "relative flex items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150",
                collapsed && "justify-center px-0 py-2",
                isActive
                  ? "text-white dark:text-[#08130e]"
                  : "text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
              )}
              aria-current={isActive ? "page" : undefined}
            >
              {isActive && (
                <motion.span
                  layoutId="sidebar-active-pill"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  className="absolute inset-0 rounded-[10px] bg-ur-forest shadow-xs"
                />
              )}
              <Icon className="relative z-10 h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
            </Link>
          );
        })}

        <div className="my-2.5 border-t border-ur-border pt-2.5">
          {!collapsed && (
            <p className="mb-1 px-2.5 text-[10px] font-semibold tracking-wider text-ur-slate uppercase">
              Settings
            </p>
          )}
          {SECONDARY_NAV.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-150",
                  collapsed && "justify-center px-0 py-2",
                  isActive
                    ? "bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]"
                    : "text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="mt-auto shrink-0 border-t border-ur-border px-1 pt-2">
        <div
          className={cn(
            "flex items-center gap-2 rounded-[10px] px-1 py-1.5",
            collapsed && "flex-col justify-center gap-1"
          )}
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ur-accent-bg)] font-display text-xs font-semibold text-[var(--ur-accent-fg)]"
          >
            {getInitials(user?.fullName ?? "", user?.email ?? "")}
          </span>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-ur-ink">{displayName}</p>
              <p className="truncate text-[11px] text-ur-slate">{metaLine}</p>
            </div>
          )}
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user?: ShellUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const toggleAssistant = useUiStore((s) => s.toggleAssistant);
  const assistantOpen = useUiStore((s) => s.assistantOpen);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("upwardrole-sidebar-collapsed");
      if (saved === "1") setSidebarCollapsed(true);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleSidebar = React.useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("upwardrole-sidebar-collapsed", next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-ur-canvas transition-colors duration-200">
      {/* Desktop sidebar — truly fixed & static on screen, collapsible */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden h-dvh border-r border-ur-border bg-ur-surface transition-[width] duration-200 md:block",
          sidebarCollapsed ? "w-[74px]" : "w-[248px]"
        )}
      >
        <SidebarContent
          user={user}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebar}
        />
      </aside>

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="fixed inset-0 z-50 flex md:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/45 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: UR_EASE }}
              className="relative z-10 flex w-[272px] max-w-[85vw] flex-col bg-ur-surface shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="absolute top-3.5 right-3 rounded-lg p-1.5 text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
              <SidebarContent user={user} onNavigate={() => setMobileNavOpen(false)} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main area (offset by fixed sidebar width on desktop) */}
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-1 flex-col transition-[padding-left] duration-200",
          sidebarCollapsed ? "md:pl-[74px]" : "md:pl-[248px]"
        )}
      >
        {/* Compact mobile top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-ur-border bg-ur-surface/90 px-4 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-1.5 text-ur-ink hover:bg-ur-surface-muted"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <Link href="/overview" aria-label="UpwardRole home">
              <BrandLogo />
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild size="sm">
              <Link href="/applications/new">
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New
              </Link>
            </Button>
          </div>
        </header>

        {/* Desktop top utility strip */}
        <div className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-ur-border bg-ur-surface/90 px-6 backdrop-blur-md md:flex">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!sidebarCollapsed}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ur-border bg-ur-canvas px-2.5 text-xs font-medium text-ur-slate transition-colors hover:border-ur-emerald/40 hover:text-ur-ink"
          >
            {sidebarCollapsed ? (
              <>
                <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Expand menu</span>
              </>
            ) : (
              <>
                <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Collapse menu</span>
              </>
            )}
          </button>
          <div className="flex items-center gap-2.5">
            <ThemeToggle showLabel />
            <Button
              variant="outline"
              size="sm"
              onClick={toggleAssistant}
              aria-expanded={assistantOpen}
              className="hidden lg:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-ur-emerald-text" aria-hidden="true" />
              {assistantOpen ? "Hide AI Coach" : "Open AI Coach"}
            </Button>
          </div>
        </div>

        <main id="main-content" className="min-w-0 flex-1 p-5 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-24">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: UR_EASE }}
            className="mx-auto max-w-6xl"
          >
            {children}
          </motion.div>
        </main>
        <AiCoachPanel />
      </div>
    </div>
  );
}
