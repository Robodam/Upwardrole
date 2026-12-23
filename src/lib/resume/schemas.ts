import { z } from "zod";
import { regionCodeSchema } from "@/lib/applications/schemas";

export const templateIdSchema = z.enum([
  "corporate_ats",
  "professional_classic",
  "modern_minimal",
  "technical_professional",
  "graduate_entry",
]);

export const styleOptionsSchema = z.object({
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  fontScale: z.enum(["compact", "standard", "relaxed"]).optional(),
  showSectionDividers: z.boolean().optional(),
});

export const createResumeSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  templateId: templateIdSchema.optional(),
  cloneFromResumeId: z.string().uuid().optional(),
});

export const patchResumeSchema = z.object({
  expectedRevision: z.number().int().min(1),
  title: z.string().min(2).max(160).optional(),
  templateId: templateIdSchema.optional(),
  targetRegion: regionCodeSchema.optional(),
  styleOptions: styleOptionsSchema.optional(),
  sectionOrder: z.array(z.string().uuid()).optional(),
});

export const addSectionSchema = z.object({
  sectionType: z.enum([
    "summary",
    "experience",
    "skills",
    "education",
    "certifications",
    "projects",
    "volunteering",
    "custom",
  ]),
  heading: z.string().min(1).max(100),
  content: z.record(z.unknown()).default({}),
});

export const patchSectionSchema = z.object({
  expectedRevision: z.number().int().min(1),
  heading: z.string().min(1).max(100).optional(),
  content: z.record(z.unknown()).optional(),
  isVisible: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const aiSectionActionSchema = z.object({
  action: z.enum([
    "professional",
    "concise",
    "clarity",
    "transferable",
    "deduplicate",
    "tailor",
  ]),
  targetText: z.string().min(10).max(5000),
});

export const createVersionSnapshotSchema = z.object({
  snapshotTitle: z.string().min(2).max(160).optional(),
});

export const exportResumeSchema = z.object({
  format: z.enum(["pdf", "docx"]).default("pdf"),
});

export const resumeComposerOutputSchema = z.object({
  summary: z.string().max(1200),
  experienceRewrites: z
    .array(
      z.object({
        index: z.number().int().min(0),
        bullets: z.array(z.string().max(500)).max(12),
      })
    )
    .max(20)
    .optional()
    .default([]),
  skillsOrder: z.array(z.string().max(80)).max(40).optional().default([]),
  tailoringNotes: z.array(z.string().max(300)).max(6).optional().default([]),
});

export const semanticAtsOutputSchema = z.object({
  requirementScore: z.number().int().min(0).max(100),
  recommendations: z
    .array(
      z.object({
        title: z.string().min(3).max(140),
        explanation: z.string().min(5).max(400),
        priority: z.enum(["high", "medium", "low"]),
      })
    )
    .max(8),
});
