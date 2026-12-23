import { z } from "zod";

export const sourceRefSchema = z.object({
  entityType: z.enum([
    "experience",
    "achievement",
    "skill",
    "education",
    "certification",
    "project",
    "volunteering",
  ]),
  entityId: z.string().uuid(),
  snippet: z.string().max(400).optional(),
});

export const extractedRequirementSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(600).optional(),
  priority: z.enum(["essential", "desirable"]),
  category: z.enum([
    "technical_skill",
    "soft_skill",
    "responsibility",
    "qualification",
    "certification",
    "experience",
    "keyword",
  ]),
  keywords: z.array(z.string().min(1).max(80)).max(15),
});

export const jobAnalysisOutputSchema = z.object({
  summary: z.string().max(500),
  requirements: z.array(extractedRequirementSchema).min(1).max(40),
});

export const evidenceMatchItemSchema = z.object({
  requirementId: z.string().uuid(),
  classification: z.enum([
    "demonstrated",
    "transferable",
    "additional_evidence_needed",
    "no_evidence_found",
  ]),
  rationale: z.string().min(5).max(600),
  sourceRefs: z.array(sourceRefSchema).max(10),
  followUpQuestion: z.string().max(300).optional(),
});

export const evidenceMatchOutputSchema = z.object({
  matches: z.array(evidenceMatchItemSchema),
});

export const rewriteProposalSchema = z.object({
  original: z.string(),
  proposed: z.string().min(1),
  explanation: z.string().min(5).max(500),
  changedFactsWarning: z.boolean(),
});

export const trustCheckIssueOutputSchema = z.object({
  issueType: z.enum([
    "unsupported_claim",
    "contradictory_dates",
    "duplicate_responsibility",
    "vague_claim",
    "repeated_wording",
    "unverified_credential",
    "metric_mismatch",
  ]),
  severity: z.enum(["high", "medium", "low"]),
  title: z.string().min(3).max(160),
  explanation: z.string().min(5).max(600),
  flaggedText: z.string().max(500).optional(),
  suggestedCorrection: z.string().max(800).optional(),
});

export const interviewQuestionOutputSchema = z.object({
  category: z.enum([
    "general",
    "behavioural",
    "technical",
    "situational",
    "competency",
    "experience_specific",
  ]),
  questionText: z.string().min(10).max(500),
  intentExplanation: z.string().max(300).optional(),
  starHints: z
    .object({
      situation: z.string(),
      task: z.string(),
      action: z.string(),
      result: z.string(),
    })
    .optional(),
});

export const interviewEvaluationOutputSchema = z.object({
  relevanceScore: z.number().int().min(1).max(5),
  clarityScore: z.number().int().min(1).max(5),
  specificityScore: z.number().int().min(1).max(5),
  structureScore: z.number().int().min(1).max(5),
  evidenceScore: z.number().int().min(1).max(5),
  starBreakdown: z.object({
    situation: z.string(),
    task: z.string(),
    action: z.string(),
    result: z.string(),
  }),
  strengths: z.array(z.string()).min(1).max(4),
  improvements: z.array(z.string()).min(1).max(3),
  suggestedRewriteOutline: z.string().max(800).optional(),
});

export const AI_PROMPT_VERSION = "v1.0";
