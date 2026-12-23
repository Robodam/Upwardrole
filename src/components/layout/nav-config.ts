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
  Target,
  UserRound,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const PRIMARY_NAV: NavItem[] = [
  { label: "Overview", href: "/overview", icon: LayoutDashboard },
  { label: "Resume Studio", href: "/resume-studio", icon: FileText },
  { label: "Job Match", href: "/job-match", icon: Target },
  { label: "Job Marketplace", href: "/jobs", icon: Search },
  { label: "Interview Coach", href: "/interview-coach", icon: MessageSquareText },
  { label: "Opportunity Hub", href: "/applications", icon: Briefcase },
  { label: "Career Profile", href: "/career-profile", icon: UserRound },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "Templates", href: "/templates", icon: LayoutTemplate },
  { label: "Job Alerts", href: "/settings/alerts", icon: Bell },
  { label: "Billing & Plans", href: "/settings/billing", icon: CreditCard },
  { label: "Regional Preferences", href: "/settings/regional", icon: Globe2 },
  { label: "Account & Privacy", href: "/settings", icon: Settings },
  { label: "Help Centre", href: "/settings/help", icon: HelpCircle },
];
