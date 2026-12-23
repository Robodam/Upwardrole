export type RegionCode = "GB" | "US" | "CA" | "AU" | "IE" | "NG" | "DE" | "FR" | "NL";

export type ExperienceLevel =
  | "student_graduate"
  | "entry"
  | "mid"
  | "senior"
  | "lead_manager"
  | "executive"
  | "career_changer";

export type ProvenanceOrigin =
  | "user_entered"
  | "uploaded_parsed"
  | "ai_suggested"
  | "ai_rewritten";

export type ReviewStatus = "confirmed" | "pending_review" | "rejected";

export type ApplicationStatus =
  | "draft"
  | "resume_in_progress"
  | "ready_to_apply"
  | "applied"
  | "interview_preparation"
  | "interview_completed"
  | "archived";

export type RequirementPriority = "essential" | "desirable";

export type RequirementCategory =
  | "technical_skill"
  | "soft_skill"
  | "responsibility"
  | "qualification"
  | "certification"
  | "experience"
  | "keyword";

export type MatchClassification =
  | "demonstrated"
  | "transferable"
  | "additional_evidence_needed"
  | "no_evidence_found";

export type TrustCheckSeverity = "high" | "medium" | "low";

export type TrustCheckIssueType =
  | "unsupported_claim"
  | "contradictory_dates"
  | "duplicate_responsibility"
  | "vague_claim"
  | "repeated_wording"
  | "unverified_credential"
  | "metric_mismatch";

export type IssueResolution = "open" | "accepted" | "rejected" | "resolved_manual";

export type QuestionCategory =
  | "general"
  | "behavioural"
  | "technical"
  | "situational"
  | "competency"
  | "experience_specific";

export type PlanTier = "free" | "pro" | "premium";

export type TemplateId =
  | "corporate_ats"
  | "professional_classic"
  | "modern_minimal"
  | "technical_professional"
  | "graduate_entry";

export type ResumeSectionType =
  | "contact"
  | "summary"
  | "experience"
  | "skills"
  | "education"
  | "certifications"
  | "projects"
  | "volunteering"
  | "custom";

export interface SourceRef {
  entityType:
    | "experience"
    | "achievement"
    | "skill"
    | "education"
    | "certification"
    | "project"
    | "volunteering";
  entityId: string;
  snippet?: string;
}

export type AssistantContextScope =
  | "global"
  | "career_profile"
  | "job_match"
  | "resume_studio"
  | "interview_coach";

export interface ApiSuccess<T> {
  data: T;
  meta: { requestId: string };
}

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION_ERROR"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "AI_TIMEOUT"
  | "AI_INVALID_OUTPUT"
  | "AI_PROVIDER_ERROR"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "PARSE_FAILED"
  | "INTERNAL_ERROR";

export interface ApiError {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
    retryable: boolean;
  };
  meta: { requestId: string };
}
