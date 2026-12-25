import { PLAN_QUOTAS } from "@/lib/quotas/plans";
import type { PlanTier } from "@/types/domain";

export type FeatureKey =
  | "active_applications"
  | "resume_versions_per_app"
  | "resume_generations"
  | "ai_assistant_messages"
  | "ai_section_actions"
  | "ats_semantic_checks"
  | "trustcheck_runs"
  | "interview_sessions"
  | "interview_questions_max"
  | "saved_jobs"
  | "job_alerts"
  | "docx_export"
  | "premium_templates"
  | "instant_job_alerts"
  | "interview_max_duration_min"
  | "interview_monthly_minutes"
  | "group_interview_max_participants"
  | "profile_viewers_limit"
  | "sponsored_ads_limit";

export type ResetPeriod = "none" | "daily" | "monthly";

export interface FeatureEntitlement {
  key: FeatureKey;
  label: string;
  enabled: boolean;
  limit: number | null; // null = unlimited when enabled
  resetPeriod: ResetPeriod;
}

export interface UsageMeter extends FeatureEntitlement {
  used: number;
  remaining: number | null;
}

export const DEFAULT_ENTITLEMENTS: Record<PlanTier, Record<FeatureKey, FeatureEntitlement>> = {
  free: {
    active_applications: { key: "active_applications", label: "Active job applications", enabled: true, limit: PLAN_QUOTAS.free.maxActiveApplications, resetPeriod: "none" },
    resume_versions_per_app: { key: "resume_versions_per_app", label: "CV versions per application", enabled: true, limit: PLAN_QUOTAS.free.maxResumeVersionsPerApp, resetPeriod: "none" },
    resume_generations: { key: "resume_generations", label: "AI CV generations per month", enabled: true, limit: PLAN_QUOTAS.free.fullResumeGenerationsPerMonth, resetPeriod: "monthly" },
    ai_assistant_messages: { key: "ai_assistant_messages", label: "UR Coach messages per day", enabled: true, limit: PLAN_QUOTAS.free.aiAssistantMessagesPerDay, resetPeriod: "daily" },
    ai_section_actions: { key: "ai_section_actions", label: "AI CV section rewrites per day", enabled: true, limit: 10, resetPeriod: "daily" },
    ats_semantic_checks: { key: "ats_semantic_checks", label: "Semantic ATS deep checks per day", enabled: true, limit: PLAN_QUOTAS.free.atsLlmRunsPerDay, resetPeriod: "daily" },
    trustcheck_runs: { key: "trustcheck_runs", label: "TrustCheck audits per day", enabled: true, limit: 3, resetPeriod: "daily" },
    interview_sessions: { key: "interview_sessions", label: "Mock interview sessions per month", enabled: true, limit: PLAN_QUOTAS.free.interviewSessionsPerMonth, resetPeriod: "monthly" },
    interview_questions_max: { key: "interview_questions_max", label: "Max questions per interview", enabled: true, limit: PLAN_QUOTAS.free.maxQuestionsPerInterview, resetPeriod: "none" },
    saved_jobs: { key: "saved_jobs", label: "Saved marketplace jobs", enabled: true, limit: 5, resetPeriod: "none" },
    job_alerts: { key: "job_alerts", label: "Job alert profiles", enabled: true, limit: 1, resetPeriod: "none" },
    docx_export: { key: "docx_export", label: "Semantic DOCX export", enabled: false, limit: 0, resetPeriod: "none" },
    premium_templates: { key: "premium_templates", label: "All 5 ATS-conscious templates", enabled: false, limit: 0, resetPeriod: "none" },
    instant_job_alerts: { key: "instant_job_alerts", label: "Instant email job alerts", enabled: false, limit: 0, resetPeriod: "none" },
    interview_max_duration_min: { key: "interview_max_duration_min", label: "Max mock interview duration (minutes)", enabled: true, limit: 10, resetPeriod: "none" },
    interview_monthly_minutes: { key: "interview_monthly_minutes", label: "Monthly interview minutes allowance", enabled: true, limit: 30, resetPeriod: "monthly" },
    group_interview_max_participants: { key: "group_interview_max_participants", label: "Max participants per video interview", enabled: true, limit: 2, resetPeriod: "none" },
    profile_viewers_limit: { key: "profile_viewers_limit", label: "Distinct profile viewers visible", enabled: true, limit: 4, resetPeriod: "monthly" },
    sponsored_ads_limit: { key: "sponsored_ads_limit", label: "Active sponsored advertisements", enabled: true, limit: 2, resetPeriod: "none" },
  },
  pro: {
    active_applications: { key: "active_applications", label: "Active job applications", enabled: true, limit: PLAN_QUOTAS.pro.maxActiveApplications, resetPeriod: "none" },
    resume_versions_per_app: { key: "resume_versions_per_app", label: "CV versions per application", enabled: true, limit: null, resetPeriod: "none" },
    resume_generations: { key: "resume_generations", label: "AI CV generations per month", enabled: true, limit: PLAN_QUOTAS.pro.fullResumeGenerationsPerMonth, resetPeriod: "monthly" },
    ai_assistant_messages: { key: "ai_assistant_messages", label: "UR Coach messages per day", enabled: true, limit: PLAN_QUOTAS.pro.aiAssistantMessagesPerDay, resetPeriod: "daily" },
    ai_section_actions: { key: "ai_section_actions", label: "AI CV section rewrites per day", enabled: true, limit: 100, resetPeriod: "daily" },
    ats_semantic_checks: { key: "ats_semantic_checks", label: "Semantic ATS deep checks per day", enabled: true, limit: PLAN_QUOTAS.pro.atsLlmRunsPerDay, resetPeriod: "daily" },
    trustcheck_runs: { key: "trustcheck_runs", label: "TrustCheck audits per day", enabled: true, limit: 30, resetPeriod: "daily" },
    interview_sessions: { key: "interview_sessions", label: "Mock interview sessions per month", enabled: true, limit: PLAN_QUOTAS.pro.interviewSessionsPerMonth, resetPeriod: "monthly" },
    interview_questions_max: { key: "interview_questions_max", label: "Max questions per interview", enabled: true, limit: PLAN_QUOTAS.pro.maxQuestionsPerInterview, resetPeriod: "none" },
    saved_jobs: { key: "saved_jobs", label: "Saved marketplace jobs", enabled: true, limit: 100, resetPeriod: "none" },
    job_alerts: { key: "job_alerts", label: "Job alert profiles", enabled: true, limit: 10, resetPeriod: "none" },
    docx_export: { key: "docx_export", label: "Semantic DOCX export", enabled: true, limit: null, resetPeriod: "none" },
    premium_templates: { key: "premium_templates", label: "All 5 ATS-conscious templates", enabled: true, limit: null, resetPeriod: "none" },
    instant_job_alerts: { key: "instant_job_alerts", label: "Instant email job alerts", enabled: false, limit: 0, resetPeriod: "none" },
    interview_max_duration_min: { key: "interview_max_duration_min", label: "Max mock interview duration (minutes)", enabled: true, limit: 60, resetPeriod: "none" },
    interview_monthly_minutes: { key: "interview_monthly_minutes", label: "Monthly interview minutes allowance", enabled: true, limit: 300, resetPeriod: "monthly" },
    group_interview_max_participants: { key: "group_interview_max_participants", label: "Max participants per video interview", enabled: true, limit: 6, resetPeriod: "none" },
    profile_viewers_limit: { key: "profile_viewers_limit", label: "Distinct profile viewers visible", enabled: true, limit: 25, resetPeriod: "monthly" },
    sponsored_ads_limit: { key: "sponsored_ads_limit", label: "Active sponsored advertisements", enabled: true, limit: 10, resetPeriod: "none" },
  },
  premium: {
    active_applications: { key: "active_applications", label: "Active job applications", enabled: true, limit: null, resetPeriod: "none" },
    resume_versions_per_app: { key: "resume_versions_per_app", label: "CV versions per application", enabled: true, limit: null, resetPeriod: "none" },
    resume_generations: { key: "resume_generations", label: "AI CV generations per month", enabled: true, limit: PLAN_QUOTAS.premium.fullResumeGenerationsPerMonth, resetPeriod: "monthly" },
    ai_assistant_messages: { key: "ai_assistant_messages", label: "UR Coach messages per day", enabled: true, limit: PLAN_QUOTAS.premium.aiAssistantMessagesPerDay, resetPeriod: "daily" },
    ai_section_actions: { key: "ai_section_actions", label: "AI CV section rewrites per day", enabled: true, limit: 300, resetPeriod: "daily" },
    ats_semantic_checks: { key: "ats_semantic_checks", label: "Semantic ATS deep checks per day", enabled: true, limit: PLAN_QUOTAS.premium.atsLlmRunsPerDay, resetPeriod: "daily" },
    trustcheck_runs: { key: "trustcheck_runs", label: "TrustCheck audits per day", enabled: true, limit: 100, resetPeriod: "daily" },
    interview_sessions: { key: "interview_sessions", label: "Mock interview sessions per month", enabled: true, limit: PLAN_QUOTAS.premium.interviewSessionsPerMonth, resetPeriod: "monthly" },
    interview_questions_max: { key: "interview_questions_max", label: "Max questions per interview", enabled: true, limit: PLAN_QUOTAS.premium.maxQuestionsPerInterview, resetPeriod: "none" },
    saved_jobs: { key: "saved_jobs", label: "Saved marketplace jobs", enabled: true, limit: null, resetPeriod: "none" },
    job_alerts: { key: "job_alerts", label: "Job alert profiles", enabled: true, limit: null, resetPeriod: "none" },
    docx_export: { key: "docx_export", label: "Semantic DOCX export", enabled: true, limit: null, resetPeriod: "none" },
    premium_templates: { key: "premium_templates", label: "All 5 ATS-conscious templates", enabled: true, limit: null, resetPeriod: "none" },
    instant_job_alerts: { key: "instant_job_alerts", label: "Instant email job alerts", enabled: true, limit: null, resetPeriod: "none" },
    interview_max_duration_min: { key: "interview_max_duration_min", label: "Max mock interview duration (minutes)", enabled: true, limit: 120, resetPeriod: "none" },
    interview_monthly_minutes: { key: "interview_monthly_minutes", label: "Monthly interview minutes allowance", enabled: true, limit: 900, resetPeriod: "monthly" },
    group_interview_max_participants: { key: "group_interview_max_participants", label: "Max participants per video interview", enabled: true, limit: 15, resetPeriod: "none" },
    profile_viewers_limit: { key: "profile_viewers_limit", label: "Distinct profile viewers visible", enabled: true, limit: null, resetPeriod: "monthly" },
    sponsored_ads_limit: { key: "sponsored_ads_limit", label: "Active sponsored advertisements", enabled: true, limit: 50, resetPeriod: "none" },
  },
};

export function getPeriodKey(period: ResetPeriod, now = new Date()): string {
  if (period === "daily") {
    return now.toISOString().slice(0, 10); // YYYY-MM-DD
  }
  if (period === "monthly") {
    return now.toISOString().slice(0, 7); // YYYY-MM
  }
  return "lifetime";
}

export function resolveEffectiveTier(
  planTier: string | null | undefined,
  status: string | null | undefined,
  periodEnd: string | null | undefined
): PlanTier {
  const tier: PlanTier =
    planTier === "premium" || planTier === "pro" ? planTier : "free";
  if (tier === "free") return "free";

  const activeStatuses = new Set(["active", "trialing"]);
  if (activeStatuses.has(status ?? "active")) {
    if (periodEnd && new Date(periodEnd).getTime() + 24 * 60 * 60 * 1000 < Date.now()) {
      return "free";
    }
    return tier;
  }

  // 3-day grace window for past_due payments before downgrading feature access
  if (status === "past_due" && periodEnd) {
    const graceMs = 3 * 24 * 60 * 60 * 1000;
    if (Date.now() < new Date(periodEnd).getTime() + graceMs) {
      return tier;
    }
  }

  return "free";
}
