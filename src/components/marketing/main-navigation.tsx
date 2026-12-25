"use client";

import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { useLanguage } from "@/components/i18n/language-provider";
import { Button } from "@/components/ui/button";
import { UR_EASE } from "@/components/motion/motion-primitives";
import type { TranslationKey } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";

const NAV_LINKS: Array<{ key: TranslationKey; href: string }> = [
  { key: "nav.home", href: "/" },
  { key: "nav.features", href: "/#features" },
  { key: "nav.jobs", href: "/jobs" },
  { key: "nav.sponsorship", href: "/sponsorship" },
  { key: "nav.pricing", href: "/pricing" },
  { key: "nav.resources", href: "/resources" },
  { key: "nav.about", href: "/about" },
];

export function MainNavigation() {
  const { t } = useLanguage();
  const [scrolled, setScrolled] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all duration-200",
        scrolled
          ? "border-b border-ur-border bg-ur-canvas/85 shadow-[0_6px_24px_rgba(23,37,31,0.06)] backdrop-blur-lg dark:bg-ur-canvas/85 dark:shadow-[0_6px_24px_rgba(0,0,0,0.3)]"
          : "border-b border-transparent bg-ur-canvas/60 backdrop-blur-sm"
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-6">
        <Link href="/" aria-label="UpwardRole home" className="shrink-0">
          <BrandLogo />
        </Link>

        <nav
          aria-label="Marketing navigation"
          className="hidden items-center gap-1 lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.key}
              href={link.href}
              className="group relative rounded-lg px-3 py-2 text-sm font-medium text-ur-slate transition-colors hover:text-ur-ink"
            >
              <span>{t(link.key)}</span>
              <span
                aria-hidden="true"
                className="absolute right-3 bottom-1 left-3 h-0.5 origin-left scale-x-0 rounded-full bg-ur-emerald transition-transform duration-200 group-hover:scale-x-100"
              />
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          <ThemeToggle />
          <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/login">{t("nav.signin")}</Link>
          </Button>
          <Button size="sm" asChild className="hidden sm:inline-flex">
            <Link href="/signup">
              {t("nav.getstarted")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-ur-border bg-ur-surface text-ur-ink lg:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: UR_EASE }}
            className="overflow-hidden border-b border-ur-border bg-ur-surface lg:hidden"
          >
            <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-4">
              <div className="mb-2">
                <LanguageSwitcher />
              </div>
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.key}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-ur-ink transition-colors hover:bg-ur-surface-muted"
                >
                  {t(link.key)}
                </Link>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-ur-border pt-3">
                <Button variant="outline" asChild>
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    {t("nav.signin")}
                  </Link>
                </Button>
                <Button asChild>
                  <Link href="/signup" onClick={() => setMobileOpen(false)}>
                    Get Started
                  </Link>
                </Button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
