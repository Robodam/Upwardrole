import { z } from "zod";

export const regionCodeSchema = z.enum([
  "GB",
  "US",
  "CA",
  "AU",
  "IE",
  "NG",
  "DE",
  "FR",
  "NL",
]);

export const applicationStatusSchema = z.enum([
  "draft",
  "resume_in_progress",
  "ready_to_apply",
  "applied",
  "interview_preparation",
  "interview_completed",
  "archived",
]);

export const experienceLevelSchema = z.enum([
  "student_graduate",
  "entry",
  "mid",
  "senior",
  "lead_manager",
  "executive",
  "career_changer",
]);

export const requirementPrioritySchema = z.enum(["essential", "desirable"]);

export const requirementCategorySchema = z.enum([
  "technical_skill",
  "soft_skill",
  "responsibility",
  "qualification",
  "certification",
  "experience",
  "keyword",
]);

export const matchClassificationSchema = z.enum([
  "demonstrated",
  "transferable",
  "additional_evidence_needed",
  "no_evidence_found",
]);

export const createApplicationSchema = z.object({
  jobTitle: z.string().min(2).max(180),
  companyName: z.string().max(160).nullable().optional(),
  jobDescription: z.string().max(40_000).optional().default(""),
  jobUrl: z.string().max(500).nullable().optional(),
  targetRegion: regionCodeSchema.default("GB"),
  experienceLevel: experienceLevelSchema.nullable().optional(),
});

export const patchApplicationSchema = z.object({
  jobTitle: z.string().min(2).max(180).optional(),
  companyName: z.string().max(160).nullable().optional(),
  jobDescription: z.string().max(40_000).optional(),
  jobUrl: z.string().max(500).nullable().optional(),
  targetRegion: regionCodeSchema.optional(),
  regionOverrides: z.record(z.unknown()).optional(),
  experienceLevel: experienceLevelSchema.nullable().optional(),
  status: applicationStatusSchema.optional(),
});

export const createRequirementSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(600).nullable().optional(),
  priority: requirementPrioritySchema.default("essential"),
  category: requirementCategorySchema.default("technical_skill"),
  keywords: z.array(z.string().min(1).max(80)).max(15).optional().default([]),
});

export const patchRequirementSchema = createRequirementSchema.partial();

export const patchEvidenceMatchSchema = z.object({
  classification: matchClassificationSchema.optional(),
  userNote: z.string().max(800).nullable().optional(),
  reviewStatus: z.enum(["confirmed", "pending_review", "rejected"]).optional(),
});

export const APPLICATION_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  resume_in_progress: "Resume in progress",
  ready_to_apply: "Ready to apply",
  applied: "Applied",
  interview_preparation: "Interview prep",
  interview_completed: "Interview completed",
  archived: "Archived",
};
