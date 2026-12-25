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
  Megaphone,
  MessageCircle,
  MessageSquareText,
  Newspaper,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Target,
  TrendingUp,
  UserRound,
  Users,
  Video,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  tourId?: string;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: "Dashboard", href: "/overview", icon: LayoutDashboard, tourId: "nav-overview" },
  { label: "Resume Studio", href: "/resume-studio", icon: FileText, tourId: "nav-resume-studio" },
  { label: "Job Match", href: "/job-match", icon: Target, tourId: "nav-job-match" },
  { label: "Find Jobs", href: "/jobs", icon: Search, tourId: "nav-jobs" },
  { label: "Applications", href: "/applications", icon: Briefcase, tourId: "nav-applications" },
  { label: "Interview Centre", href: "/interview-centre", icon: Video, tourId: "nav-interview-coach" },
  { label: "Interview Coach", href: "/interview-coach", icon: MessageSquareText },
  { label: "My Career Growth", href: "/career-growth", icon: TrendingUp },
  { label: "Network", href: "/network", icon: Users },
  { label: "Community", href: "/community", icon: Newspaper },
  { label: "Messages", href: "/messages", icon: MessageCircle },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Career Profile", href: "/career-profile", icon: UserRound, tourId: "nav-career-profile" },
  { label: "Advertising Manager", href: "/advertising", icon: Megaphone },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "Templates", href: "/templates", icon: LayoutTemplate, tourId: "nav-templates" },
  { label: "Job Alerts", href: "/settings/alerts", icon: Bell },
  { label: "Subscription", href: "/settings/billing", icon: CreditCard },
  { label: "Security & MFA", href: "/settings/security", icon: ShieldCheck },
  { label: "Privacy Centre", href: "/settings/privacy", icon: Shield },
  { label: "Regional Preferences", href: "/settings/regional", icon: Globe2 },
  { label: "Account & Settings", href: "/settings", icon: Settings, tourId: "nav-settings" },
  { label: "Help Centre", href: "/settings/help", icon: HelpCircle },
];
