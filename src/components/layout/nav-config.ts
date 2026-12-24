import type { LucideIcon } from "lucide-react";
import {
  Bell,
  Briefcase,
  CreditCard,
  FileText,
  Globe2,
  HelpCircle,
  LayoutDashboard,
  LayoutTemplate,
  MessageSquareText,
  Search,
  Settings,
  ShieldCheck,
  Target,
  UserRound,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  tourId?: string;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: "Overview", href: "/overview", icon: LayoutDashboard, tourId: "nav-overview" },
  { label: "Resume Studio", href: "/resume-studio", icon: FileText, tourId: "nav-resume-studio" },
  { label: "Job Match", href: "/job-match", icon: Target, tourId: "nav-job-match" },
  { label: "Job Marketplace", href: "/jobs", icon: Search, tourId: "nav-jobs" },
  { label: "Interview Coach", href: "/interview-coach", icon: MessageSquareText, tourId: "nav-interview-coach" },
  { label: "Opportunity Hub", href: "/applications", icon: Briefcase, tourId: "nav-applications" },
  { label: "Career Profile", href: "/career-profile", icon: UserRound, tourId: "nav-career-profile" },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "Templates", href: "/templates", icon: LayoutTemplate, tourId: "nav-templates" },
  { label: "Job Alerts", href: "/settings/alerts", icon: Bell },
  { label: "Billing & Plans", href: "/settings/billing", icon: CreditCard },
  { label: "Security & MFA", href: "/settings/security", icon: ShieldCheck },
  { label: "Regional Preferences", href: "/settings/regional", icon: Globe2 },
  { label: "Account & Privacy", href: "/settings", icon: Settings, tourId: "nav-settings" },
  { label: "Help Centre", href: "/settings/help", icon: HelpCircle },
];
