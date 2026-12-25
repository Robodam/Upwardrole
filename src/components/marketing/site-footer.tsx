import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";

export function SiteFooter() {
  return (
    <footer className="border-t border-ur-border bg-ur-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div className="space-y-3 sm:col-span-2 lg:col-span-1">
          <BrandLogo />
          <p className="max-w-xs text-xs leading-relaxed text-ur-slate">
            Build Your Next Move. Make Your Potential Visible. Evidence-based career tools built
            for global job seekers.
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <p className="font-display text-xs font-semibold tracking-wider text-ur-ink uppercase">
            Product
          </p>
          <ul className="space-y-2 text-xs text-ur-slate">
            <li><Link href="/#features" className="hover:text-ur-ink">Features</Link></li>
            <li><Link href="/jobs" className="hover:text-ur-ink">Job Marketplace</Link></li>
            <li><Link href="/sponsorship" className="hover:text-ur-ink">Sponsorship</Link></li>
            <li><Link href="/pricing" className="hover:text-ur-ink">Pricing</Link></li>
            <li><Link href="/resources" className="hover:text-ur-ink">Career Resources</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5 text-sm">
          <p className="font-display text-xs font-semibold tracking-wider text-ur-ink uppercase">
            Workspace
          </p>
          <ul className="space-y-2 text-xs text-ur-slate">
            <li><Link href="/overview" className="hover:text-ur-ink">Overview</Link></li>
            <li><Link href="/career-profile" className="hover:text-ur-ink">Career Profile</Link></li>
            <li><Link href="/resume-studio" className="hover:text-ur-ink">Resume Studio</Link></li>
            <li><Link href="/interview-coach" className="hover:text-ur-ink">UR Coach</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5 text-sm">
          <p className="font-display text-xs font-semibold tracking-wider text-ur-ink uppercase">
            Account &amp; Trust
          </p>
          <ul className="space-y-2 text-xs text-ur-slate">
            <li><Link href="/about" className="hover:text-ur-ink">About UpwardRole</Link></li>
            <li><Link href="/contact" className="hover:text-ur-ink">Contact Us</Link></li>
            <li><Link href="/privacy" className="hover:text-ur-ink">Privacy Policy</Link></li>
            <li><Link href="/terms" className="hover:text-ur-ink">Terms &amp; Conditions</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ur-border">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-5 py-5 text-xs text-ur-slate sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <p>© {new Date().getFullYear()} UpwardRole. All rights reserved.</p>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <p>Protected by Row Level Security · UK &amp; Global conventions</p>
          </div>
          <LanguageSwitcher className="shrink-0" />
        </div>
      </div>
    </footer>
  );
}
