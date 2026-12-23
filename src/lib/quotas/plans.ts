import type { PlanTier } from "@/types/domain";

export interface PlanQuotas {
  tier: PlanTier;
  label: string;
  priceMonthlyGbp: number;
  maxActiveApplications: number | null;
  maxResumeVersionsPerApp: number | null;
  aiAssistantMessagesPerDay: number;
  fullResumeGenerationsPerMonth: number;
  interviewSessionsPerMonth: number;
  maxQuestionsPerInterview: number;
  atsLlmRunsPerDay: number;
  docxExportEnabled: boolean;
}

export const PLAN_QUOTAS: Record<PlanTier, PlanQuotas> = {
  free: {
    tier: "free",
    label: "Free",
    priceMonthlyGbp: 0,
    maxActiveApplications: 1,
    maxResumeVersionsPerApp: 1,
    aiAssistantMessagesPerDay: 15,
    fullResumeGenerationsPerMonth: 2,
    interviewSessionsPerMonth: 1,
    maxQuestionsPerInterview: 5,
    atsLlmRunsPerDay: 5,
    docxExportEnabled: false,
  },
  pro: {
    tier: "pro",
    label: "Pro",
    priceMonthlyGbp: 9.99,
    maxActiveApplications: 100,
    maxResumeVersionsPerApp: null,
    aiAssistantMessagesPerDay: 150,
    fullResumeGenerationsPerMonth: 25,
    interviewSessionsPerMonth: 15,
    maxQuestionsPerInterview: 12,
    atsLlmRunsPerDay: 50,
    docxExportEnabled: true,
  },
  premium: {
    tier: "premium",
    label: "Premium",
    priceMonthlyGbp: 19.99,
    maxActiveApplications: null,
    maxResumeVersionsPerApp: null,
    aiAssistantMessagesPerDay: 500,
    fullResumeGenerationsPerMonth: 75,
    interviewSessionsPerMonth: 50,
    maxQuestionsPerInterview: 15,
    atsLlmRunsPerDay: 150,
    docxExportEnabled: true,
  },
};
