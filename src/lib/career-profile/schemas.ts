import { z } from "zod";

export const CAREER_ENTITIES = [
  "experiences",
  "achievements",
  "skills",
  "education",
  "certifications",
  "projects",
  "volunteering",
] as const;

export type CareerEntity = (typeof CAREER_ENTITIES)[number];

const dateStringOrNull = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format")
  .nullable()
  .optional();

export const reviewStatusSchema = z.enum(["confirmed", "pending_review", "rejected"]);

export const careerProfilePatchSchema = z.object({
  headline: z.string().max(180).optional(),
  professional_summary: z.string().max(2500).optional(),
  summary_status: reviewStatusSchema.optional(),
  contact_email: z.string().email().or(z.literal("")).nullable().optional(),
  phone: z.string().max(40).nullable().optional(),
  location_display: z.string().max(140).nullable().optional(),
  portfolio_url: z.string().max(240).nullable().optional(),
  linkedin_url: z.string().max(240).nullable().optional(),
});

export const entitySchemas: Record<CareerEntity, z.ZodObject<z.ZodRawShape>> = {
  experiences: z.object({
    job_title: z.string().min(1).max(160),
    employer: z.string().min(1).max(160),
    location: z.string().max(120).nullable().optional(),
    employment_type: z.string().max(60).nullable().optional(),
    start_date: dateStringOrNull,
    end_date: dateStringOrNull,
    is_current: z.boolean().optional(),
    responsibilities: z.array(z.string().max(500)).max(25).optional(),
    review_status: reviewStatusSchema.optional(),
  }),
  achievements: z.object({
    experience_id: z.string().uuid().nullable().optional(),
    statement: z.string().min(3).max(600),
    metric_value: z.string().max(80).nullable().optional(),
    evidence_note: z.string().max(400).nullable().optional(),
    review_status: reviewStatusSchema.optional(),
  }),
  skills: z.object({
    name: z.string().min(1).max(100),
    category: z
      .enum(["technical", "transferable", "tool", "language", "soft"])
      .optional(),
    proficiency: z.string().max(60).nullable().optional(),
    evidence_summary: z.string().max(400).nullable().optional(),
    review_status: reviewStatusSchema.optional(),
  }),
  education: z.object({
    institution: z.string().min(1).max(180),
    qualification: z.string().min(1).max(180),
    field_of_study: z.string().max(140).nullable().optional(),
    location: z.string().max(120).nullable().optional(),
    start_date: dateStringOrNull,
    end_date: dateStringOrNull,
    grade: z.string().max(80).nullable().optional(),
    highlights: z.array(z.string().max(400)).max(15).optional(),
    review_status: reviewStatusSchema.optional(),
  }),
  certifications: z.object({
    name: z.string().min(1).max(180),
    issuer: z.string().max(160).nullable().optional(),
    issue_date: dateStringOrNull,
    expiry_date: dateStringOrNull,
    credential_id: z.string().max(120).nullable().optional(),
    verification_status: z
      .enum(["unverified", "user_attested", "verified"])
      .optional(),
    review_status: reviewStatusSchema.optional(),
  }),
  projects: z.object({
    name: z.string().min(1).max(160),
    role: z.string().max(120).nullable().optional(),
    summary: z.string().max(800).nullable().optional(),
    url: z.string().max(240).nullable().optional(),
    technologies: z.array(z.string().max(80)).max(20).optional(),
    highlights: z.array(z.string().max(400)).max(15).optional(),
    start_date: dateStringOrNull,
    end_date: dateStringOrNull,
    review_status: reviewStatusSchema.optional(),
  }),
  volunteering: z.object({
    role: z.string().min(1).max(160),
    organisation: z.string().min(1).max(160),
    start_date: dateStringOrNull,
    end_date: dateStringOrNull,
    is_current: z.boolean().optional(),
    highlights: z.array(z.string().max(400)).max(15).optional(),
    review_status: reviewStatusSchema.optional(),
  }),
};

/**
 * Zod schema for the Career Extractor AI workflow output.
 * Dates are normalized to YYYY-MM-DD or null (never guessed).
 */
const safeIsoDate = z
  .string()
  .nullable()
  .optional()
  .transform((val) => {
    if (!val) return null;
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    if (/^\d{4}-\d{2}$/.test(trimmed)) return `${trimmed}-01`;
    return null;
  })
  .catch(null);

const safeOptionalString = (max: number) =>
  z
    .string()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => v ?? "")
    .catch("");

export const careerExtractorOutputSchema = z.object({
  headline: safeOptionalString(180),
  professionalSummary: safeOptionalString(2000),
  followUpQuestions: z.array(z.string().max(300)).max(6).nullable().optional().transform((v) => v ?? []),
  experiences: z
    .array(
      z.object({
        jobTitle: z.string().min(1).max(160),
        employer: z.string().min(1).max(160),
        location: z.string().max(120).nullable().optional(),
        startDate: safeIsoDate,
        endDate: safeIsoDate,
        isCurrent: z.boolean().nullable().optional().transform((v) => Boolean(v)),
        responsibilities: z.array(z.string().max(500)).max(20).nullable().optional().transform((v) => v ?? []),
      })
    )
    .max(20)
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  achievements: z
    .array(
      z.object({
        statement: z.string().min(3).max(600),
        metricValue: z.string().max(80).nullable().optional(),
      })
    )
    .max(25)
    .optional()
    .default([]),
  skills: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        category: z
          .enum(["technical", "transferable", "tool", "language", "soft"])
          .catch("technical"),
      })
    )
    .max(50)
    .optional()
    .default([]),
  education: z
    .array(
      z.object({
        institution: z.string().min(1).max(180),
        qualification: z.string().min(1).max(180),
        fieldOfStudy: z.string().max(140).nullable().optional(),
        startDate: safeIsoDate,
        endDate: safeIsoDate,
        grade: z.string().max(80).nullable().optional(),
      })
    )
    .max(12)
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  certifications: z
    .array(
      z.object({
        name: z.string().min(1).max(180),
        issuer: z.string().max(160).nullable().optional(),
        issueDate: safeIsoDate,
      })
    )
    .max(20)
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  projects: z
    .array(
      z.object({
        name: z.string().min(1).max(160),
        role: z.string().max(120).nullable().optional(),
        summary: z.string().max(600).nullable().optional(),
        technologies: z.array(z.string().max(80)).max(15).optional().default([]),
      })
    )
    .max(15)
    .optional()
    .default([]),
  volunteering: z
    .array(
      z.object({
        role: z.string().min(1).max(160),
        organisation: z.string().min(1).max(160),
        highlights: z.array(z.string().max(400)).max(10).optional().default([]),
      })
    )
    .max(12)
    .optional()
    .default([]),
});
