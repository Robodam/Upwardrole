"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  Crown,
  HelpCircle,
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
import { PRIMARY_NAV, SECONDARY_NAV, TOP_SOCIAL_NAV } from "@/components/layout/nav-config";
import { ProfileAccountMenu } from "@/components/layout/profile-account-menu";
import { AiCoachPanel } from "@/components/assistant/ai-coach-panel";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { SessionInactivityMonitor } from "@/components/auth/session-inactivity-monitor";
import { GlobalSearchTrigger } from "@/components/search/global-search";
import { useLanguage } from "@/components/i18n/language-provider";
import { FloatingMessagesDock } from "@/components/messages/floating-messages-dock";
import { AvailabilityStatusPicker } from "@/components/profile/availability-status-picker";
import { PageVisitRatingPrompt } from "@/components/feedback/page-visit-rating-prompt";
import { MembershipBadge } from "@/components/membership/membership-badge";
import {
  WelcomeAndTour,
  type OnboardingTourState,
} from "@/components/onboarding/welcome-and-tour";
import { MfaInviteModal } from "@/components/security/mfa-invite-modal";
import { UR_EASE } from "@/components/motion/motion-primitives";
import { useUiStore } from "@/lib/stores/ui-store";
import type { TranslationKey } from "@/lib/i18n/translations";
import type { PlanTier } from "@/types/domain";
import { cn } from "@/lib/utils";

export interface ShellUser {
  fullName: string;
  email: string;
  avatarUrl?: string | null;
  regionLabel: string;
  planLabel: string;
  planTier?: PlanTier;
  isAdmin?: boolean;
}

const NAV_LABEL_KEYS: Record<string, TranslationKey> = {
  "/overview": "app.dashboard",
  "/resume-studio": "app.resumeStudio",
  "/job-match": "app.jobMatch",
  "/jobs": "app.findJobs",
  "/applications": "app.applications",
  "/interview-centre": "app.interviewCentre",
  "/interview-coach": "app.interviewCoach",
  "/career-growth": "app.careerGrowth",
  "/network": "app.network",
  "/community": "app.community",
  "/messages": "app.messages",
  "/notifications": "app.notifications",
  "/career-profile": "app.careerProfile",
  "/advertising": "app.advertising",
  "/templates": "app.templates",
  "/settings/alerts": "app.jobAlerts",
  "/settings/billing": "app.subscription",
  "/settings/security": "app.security",
  "/settings/privacy": "app.privacyCentre",
  "/settings/regional": "app.regional",
  "/settings": "app.settings",
  "/settings/help": "app.help",
};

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
  liveAvatarUrl,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: {
  user?: ShellUser;
  liveAvatarUrl?: string | null;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const displayName = user?.fullName || user?.email || "UpwardRole member";
  const avatarUrl = liveAvatarUrl !== undefined ? liveAvatarUrl : user?.avatarUrl;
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
            {!collapsed && <span>{t("app.newApplication")}</span>}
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
              data-tour={item.tourId}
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
              {!collapsed && (
                <span className="relative z-10 truncate">
                  {NAV_LABEL_KEYS[item.href] ? t(NAV_LABEL_KEYS[item.href]!) : item.label}
                </span>
              )}
            </Link>
          );
        })}

        <div className="my-2.5 border-t border-ur-border pt-2.5">
          {!collapsed && (
            <p className="mb-1 px-2.5 text-[10px] font-semibold tracking-wider text-ur-slate uppercase">
              Resources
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
                data-tour={item.tourId}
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
                {!collapsed && (
                  <span className="truncate">
                    {NAV_LABEL_KEYS[item.href] ? t(NAV_LABEL_KEYS[item.href]!) : item.label}
                  </span>
                )}
              </Link>
            );
          })}
          {user?.isAdmin && (
            <Link
              href="/admin"
              onClick={onNavigate}
              title={collapsed ? "Admin Centre" : undefined}
              className={cn(
                "mt-1 flex items-center gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-semibold transition-colors",
                collapsed && "justify-center px-0 py-2",
                pathname === "/admin"
                  ? "bg-ur-forest text-white dark:text-[#08130e]"
                  : "bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)] hover:opacity-90"
              )}
            >
              <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">Admin Centre</span>}
            </Link>
          )}
        </div>
      </nav>

      <div className="mt-auto shrink-0 space-y-2 border-t border-ur-border px-1 pt-2.5">
        {/* Adaptive Upgrade Plan / Manage Subscription element */}
        <div data-tour="sidebar-upgrade">
          {collapsed ? (
            <Link
              href="/settings/billing"
              onClick={onNavigate}
              title={
                user?.planTier === "premium"
                  ? "Manage Subscription"
                  : user?.planTier === "pro"
                    ? "Explore Premium"
                    : "Upgrade Plan"
              }
              className={cn(
                "mx-auto flex h-9 w-9 items-center justify-center rounded-xl transition-transform hover:-translate-y-0.5",
                user?.planTier === "premium"
                  ? "border border-ur-emerald/35 bg-[var(--ur-emerald-bg)] text-ur-emerald-text"
                  : "bg-gradient-to-br from-ur-forest to-ur-emerald text-white shadow-sm"
              )}
            >
              {user?.planTier === "premium" ? (
                <Crown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
            </Link>
          ) : user?.planTier === "premium" ? (
            <Link
              href="/settings/billing"
              onClick={onNavigate}
              className="flex items-center justify-between rounded-xl border border-ur-emerald/30 bg-[var(--ur-emerald-bg)] px-3 py-2 text-xs font-medium text-ur-emerald-text transition-colors hover:border-ur-emerald/55"
            >
              <span className="flex items-center gap-2">
                <Crown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>You&apos;re on Premium</span>
              </span>
              <span className="text-[11px] opacity-80">Manage</span>
            </Link>
          ) : (
            <div className="overflow-hidden rounded-xl bg-gradient-to-br from-[#174C3C] via-[#1b5a46] to-[#2F8F6B] p-3 text-white shadow-sm">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ur-lime">
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {user?.planTier === "pro"
                    ? "Unlock UpwardRole Premium"
                    : "Unlock UpwardRole Pro"}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-white/80">
                {user?.planTier === "pro"
                  ? "Instant alerts, expanded AI credits & unlimited apps."
                  : "All 5 templates, DOCX export, AI rewrites & job alerts."}
              </p>
              <Link
                href="/settings/billing"
                onClick={onNavigate}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-ur-lime px-2.5 py-1.5 text-[11px] font-bold text-[#17251F] transition-all hover:bg-[#b8df90] active:scale-[0.98]"
              >
                {user?.planTier === "pro" ? "Explore Premium" : "Upgrade Plan"}
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        <div
          className={cn(
            "flex items-center gap-2 rounded-[10px] px-1 py-1",
            collapsed && "flex-col justify-center gap-1"
          )}
        >
          <Link
            href="/career-profile"
            onClick={onNavigate}
            aria-label="Open Career Profile"
            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--ur-accent-bg)] font-display text-xs font-semibold text-[var(--ur-accent-fg)] ring-1 ring-ur-border transition-transform hover:scale-105"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
            ) : (
              getInitials(user?.fullName ?? "", user?.email ?? "")
            )}
          </Link>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-semibold text-ur-ink">{displayName}</p>
                {user?.planTier && <MembershipBadge tier={user.planTier} className="px-1.5 py-0 text-[9px]" />}
              </div>
              <p className="truncate text-[11px] text-ur-slate">{metaLine}</p>
              <AvailabilityStatusPicker />
            </div>
          )}
          {collapsed && <AvailabilityStatusPicker compact />}
          <SignOutButton />
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  onboardingState,
  showMfaInvite = false,
  children,
}: {
  user?: ShellUser;
  onboardingState?: OnboardingTourState;
  showMfaInvite?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const toggleAssistant = useUiStore((s) => s.toggleAssistant);
  const assistantOpen = useUiStore((s) => s.assistantOpen);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mfaInviteOpen, setMfaInviteOpen] = React.useState(false);
  const [liveAvatarUrl, setLiveAvatarUrl] = React.useState<string | null | undefined>(
    user?.avatarUrl
  );
  const [unreadCounts, setUnreadCounts] = React.useState<{
    notifications: number;
    messages: number;
  }>({ notifications: 0, messages: 0 });
  const [welcomeComplete, setWelcomeComplete] = React.useState(
    Boolean(
      onboardingState?.welcomeSeenAt ||
        onboardingState?.tourCompletedAt ||
        onboardingState?.tourDismissedAt
    )
  );

  React.useEffect(() => {
    setLiveAvatarUrl(user?.avatarUrl);
  }, [user?.avatarUrl]);

  // Refresh sidebar & header profile image immediately on upload/removal
  React.useEffect(() => {
    function onProfileUpdated(e: Event) {
      const detail = (e as CustomEvent<{ avatarUrl?: string | null }>).detail;
      if (detail && "avatarUrl" in detail) {
        setLiveAvatarUrl(detail.avatarUrl ?? null);
      }
    }
    window.addEventListener("upwardrole:profile-updated", onProfileUpdated);
    return () => window.removeEventListener("upwardrole:profile-updated", onProfileUpdated);
  }, []);

  // Load unread counts for top-right Notifications & Messages icons
  React.useEffect(() => {
    let active = true;
    async function fetchBadges() {
      try {
        const [notifRes, msgRes] = await Promise.all([
          fetch("/api/v1/notifications"),
          fetch("/api/v1/messages"),
        ]);
        if (!active) return;
        let notifCount = 0;
        let msgCount = 0;
        if (notifRes.ok) {
          const nj = await notifRes.json();
          notifCount = (nj.data?.notifications ?? []).filter(
            (n: { is_read?: boolean }) => !n.is_read
          ).length;
        }
        if (msgRes.ok) {
          const mj = await msgRes.json();
          msgCount = (mj.data?.conversations ?? []).filter(
            (c: { unread?: boolean }) => Boolean(c.unread)
          ).length;
        }
        setUnreadCounts({ notifications: notifCount, messages: msgCount });
      } catch {
        // Silent
      }
    }
    void fetchBadges();
    const interval = window.setInterval(fetchBadges, 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [pathname]);

  // Show optional MFA invitation once, politely after welcome/tour isn't blocking
  React.useEffect(() => {
    if (!showMfaInvite || !welcomeComplete) return;
    const timer = window.setTimeout(() => setMfaInviteOpen(true), 1200);
    return () => window.clearTimeout(timer);
  }, [showMfaInvite, welcomeComplete]);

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
          liveAvatarUrl={liveAvatarUrl}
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
              <SidebarContent
                user={user}
                liveAvatarUrl={liveAvatarUrl}
                onNavigate={() => setMobileNavOpen(false)}
              />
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
          <div className="flex items-center gap-1">
            {TOP_SOCIAL_NAV.slice(2).map((item) => {
              const Icon = item.icon;
              const badge =
                item.href === "/notifications"
                  ? unreadCounts.notifications
                  : item.href === "/messages"
                    ? unreadCounts.messages
                    : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-lg text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {badge > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ur-emerald px-1 text-[9px] font-bold text-white">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </Link>
              );
            })}
            <ThemeToggle />
            <ProfileAccountMenu user={user} liveAvatarUrl={liveAvatarUrl} />
          </div>
        </header>

        {/* Desktop top utility strip — streamlined with top-right social icons & profile dropdown */}
        <div className="sticky top-0 z-20 hidden h-14 items-center justify-between gap-3 border-b border-ur-border bg-ur-surface/90 px-6 backdrop-blur-md md:flex">
          <div className="flex items-center gap-2">
            <GlobalSearchTrigger />
          </div>
          <div className="flex items-center gap-1.5">
            {/* Network, Community, Messages, Notifications moved to top-right */}
            <nav aria-label="Social and communication navigation" className="flex items-center gap-1">
              {TOP_SOCIAL_NAV.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const badge =
                  item.href === "/notifications"
                    ? unreadCounts.notifications
                    : item.href === "/messages"
                      ? unreadCounts.messages
                      : 0;
                const label = NAV_LABEL_KEYS[item.href] ? t(NAV_LABEL_KEYS[item.href]!) : item.label;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={label}
                    aria-label={badge > 0 ? `${label} (${badge} unread)` : label}
                    className={cn(
                      "relative inline-flex h-9 w-9 items-center justify-center rounded-xl transition-colors",
                      isActive
                        ? "bg-[var(--ur-accent-bg)] text-[var(--ur-accent-fg)]"
                        : "text-ur-slate hover:bg-ur-surface-muted hover:text-ur-ink"
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    {badge > 0 && (
                      <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ur-emerald px-1 text-[9px] font-bold text-white shadow-xs">
                        {badge > 9 ? "9+" : badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <span className="mx-1 h-5 w-px bg-ur-border" aria-hidden="true" />
            <Link
              href={`/settings/help?topic=${encodeURIComponent(pathname.split("/").filter(Boolean)[0] ?? "overview")}`}
              title="Help for this page"
              aria-label="Help guide for this page"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-ur-slate transition-colors hover:bg-ur-surface-muted hover:text-ur-ink"
            >
              <HelpCircle className="h-[18px] w-[18px]" aria-hidden="true" />
            </Link>
            <ThemeToggle />
            <Button
              variant="outline"
              size="sm"
              onClick={toggleAssistant}
              aria-expanded={assistantOpen}
              className="hidden lg:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-ur-emerald-text" aria-hidden="true" />
              {assistantOpen ? "Hide UR Coach" : "UR Coach"}
            </Button>
            <ProfileAccountMenu user={user} liveAvatarUrl={liveAvatarUrl} />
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
        <FloatingMessagesDock />
        <PageVisitRatingPrompt />
        <AiCoachPanel />
        {onboardingState && (
          <WelcomeAndTour
            initialState={onboardingState}
            userName={user?.fullName?.split(" ")[0]}
            onFinishedOrDismissed={() => setWelcomeComplete(true)}
          />
        )}
        <MfaInviteModal
          open={mfaInviteOpen}
          onDismiss={() => setMfaInviteOpen(false)}
        />
        <SessionInactivityMonitor />
      </div>
    </div>
  );
}
