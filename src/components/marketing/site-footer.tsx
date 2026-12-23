import Link from "next/link";
import { BrandLogo } from "@/components/brand/brand-logo";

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
            <li><Link href="#features" className="hover:text-ur-ink">Features</Link></li>
            <li><Link href="#how-it-works" className="hover:text-ur-ink">How It Works</Link></li>
            <li><Link href="#pricing" className="hover:text-ur-ink">Pricing</Link></li>
            <li><Link href="/templates" className="hover:text-ur-ink">Templates</Link></li>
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
            <li><Link href="/interview-coach" className="hover:text-ur-ink">Interview Coach</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5 text-sm">
          <p className="font-display text-xs font-semibold tracking-wider text-ur-ink uppercase">
            Account &amp; Trust
          </p>
          <ul className="space-y-2 text-xs text-ur-slate">
            <li><Link href="/login" className="hover:text-ur-ink">Sign In</Link></li>
            <li><Link href="/signup" className="hover:text-ur-ink">Create Account</Link></li>
            <li><Link href="#privacy" className="hover:text-ur-ink">Privacy &amp; Security</Link></li>
            <li><Link href="/settings/help" className="hover:text-ur-ink">Help Centre</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ur-border">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-2 px-5 py-5 text-xs text-ur-slate sm:flex-row sm:items-center sm:px-6">
          <p>© {new Date().getFullYear()} UpwardRole. All rights reserved.</p>
          <p>Protected by Row Level Security · UK &amp; Global conventions</p>
        </div>
      </div>
    </footer>
  );
}
