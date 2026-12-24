export interface TourStep {
  id: string;
  title: string;
  description: string;
  highlights: string[];
  selector: string; // data-tour attribute selector
  href?: string;
}

export const GUIDED_TOUR_STEPS: TourStep[] = [
  {
    id: "dashboard",
    title: "1. Dashboard Overview",
    description:
      "Your calm home base showing career progress, active applications, recent activity, and your next best step.",
    highlights: [
      "Track active applications, CVs created, and interview sessions",
      "Monitor your Career Profile completeness score",
      "Jump straight into your next recommended action",
    ],
    selector: '[data-tour="nav-overview"]',
    href: "/overview",
  },
  {
    id: "career-profile",
    title: "2. Career Profile",
    description:
      "Build your single source of truth once. Employment history, education, skills, and achievements are reused across every tailored application.",
    highlights: [
      "Upload an existing PDF/DOCX CV to extract details for review",
      "Keep confirmed facts separated from AI suggestions",
      "Reuse your saved profile whenever you create CVs or apply",
    ],
    selector: '[data-tour="nav-career-profile"]',
    href: "/career-profile",
  },
  {
    id: "resume-studio",
    title: "3. Resume Studio",
    description:
      "Create, edit, customise, and export ATS-conscious CVs tailored to individual roles and target countries.",
    highlights: [
      "Switch between 5 clean ATS-conscious templates",
      "Adapt regional spelling, paper size, and conventions per country",
      "Maintain independent CV versions and export selectable PDF or DOCX",
    ],
    selector: '[data-tour="nav-resume-studio"]',
    href: "/resume-studio",
  },
  {
    id: "job-match",
    title: "4. Job Matching",
    description:
      "Paste any job description to extract essential and desirable requirements and compare them honestly against your Career Profile evidence.",
    highlights: [
      "View transparent requirement alignment and match breakdowns",
      "Surface transferable skills without inventing experience",
      "Spot evidence gaps before tailoring your CV",
    ],
    selector: '[data-tour="nav-job-match"]',
    href: "/job-match",
  },
  {
    id: "trustcheck-ats",
    title: "5. TrustCheck & ATS Checking",
    description:
      "Analyse formatting compatibility, keyword coverage, and document credibility directly inside Resume Studio.",
    highlights: [
      "Separate checks for formatting, keywords, and requirement coverage",
      "Flag vague claims, inconsistent dates, or unsupported metrics",
      "Approve or reject every suggested correction yourself",
    ],
    selector: '[data-tour="nav-templates"]',
    href: "/templates",
  },
  {
    id: "interview-coach",
    title: "6. Interview Coach",
    description:
      "Practise role-specific mock interviews one question at a time with structured STAR guidance and saved feedback reports.",
    highlights: [
      "Generate tailored behavioural, technical, and situational questions",
      "Receive clear feedback anchored to the target role",
      "Save practice sessions and review progress anytime",
    ],
    selector: '[data-tour="nav-interview-coach"]',
    href: "/interview-coach",
  },
  {
    id: "opportunity-hub",
    title: "7. Opportunity Hub & Job Marketplace",
    description:
      "Discover vacancies, inspect UK Skilled Worker sponsor licence indicators, save jobs, track applications, and set email job alerts.",
    highlights: [
      "Filter roles by location, salary, work mode, and sponsorship status",
      "Track every application status alongside the exact CV version used",
      "Configure instant, daily, or weekly email job alerts",
    ],
    selector: '[data-tour="nav-jobs"]',
    href: "/jobs",
  },
  {
    id: "ai-assistant",
    title: "8. AI Career Assistant",
    description:
      "Your floating AI Coach stays within reach on every page to answer career questions, explain ATS feedback, or draft suggestions.",
    highlights: [
      "Context-aware guidance scoped to the tool you are viewing",
      "Suggestions never overwrite your saved CV without approval",
      "Open or collapse anytime from the bottom-right launcher",
    ],
    selector: '[data-tour="ai-coach-launcher"]',
  },
  {
    id: "settings",
    title: "9. Account, Security & Alerts Settings",
    description:
      "Update your email or password, configure optional Multi-Factor Authentication (Authenticator App or Email code), manage job alerts, and export your data.",
    highlights: [
      "Enable optional MFA and manage backup recovery codes",
      "Control email job alerts and notification preferences",
      "Replay this guided tour anytime under Help Centre or Settings",
    ],
    selector: '[data-tour="nav-settings"]',
    href: "/settings",
  },
  {
    id: "billing",
    title: "10. Subscription & Billing",
    description:
      "Compare Free, Pro, and Premium allowances, view live usage meters, upgrade or downgrade plans, and manage payment history and invoices.",
    highlights: [
      "Transparent usage counters for CVs, AI requests, and ATS checks",
      "Secure Stripe and PayPal checkouts verified server-side",
      "Upgrade or cancel cleanly without ever losing your saved data",
    ],
    selector: '[data-tour="sidebar-upgrade"]',
    href: "/settings/billing",
  },
];
