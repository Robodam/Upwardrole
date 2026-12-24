import { z } from "zod";
import { regionCodeSchema, experienceLevelSchema } from "@/lib/applications/schemas";

export const createVacancySchema = z.object({
  jobTitle: z.string().min(2).max(160),
  companyName: z.string().min(2).max(160),
  companyDescription: z.string().max(1200).optional().default(""),
  companyWebsite: z.string().max(300).nullable().optional(),
  industry: z.string().min(2).max(100).default("Technology"),
  jobDescription: z.string().min(30).max(20_000),
  responsibilities: z.array(z.string().max(400)).max(20).optional().default([]),
  requiredQualifications: z.array(z.string().max(400)).max(15).optional().default([]),
  requiredExperience: z.string().max(300).nullable().optional(),
  requiredSkills: z.array(z.string().max(80)).max(25).optional().default([]),
  experienceLevel: experienceLevelSchema.nullable().optional(),
  employmentType: z
    .enum(["full_time", "part_time", "contract", "temporary", "internship", "apprenticeship"])
    .default("full_time"),
  salaryMin: z.number().min(0).max(1_000_000).nullable().optional(),
  salaryMax: z.number().min(0).max(1_000_000).nullable().optional(),
  salaryPeriod: z.enum(["annual", "hourly"]).optional().default("annual"),
  salaryCurrency: z.enum(["GBP", "USD", "EUR", "CAD"]).default("GBP"),
  location: z.string().min(2).max(140),
  region: regionCodeSchema.default("GB"),
  workMode: z.enum(["onsite", "hybrid", "remote"]).default("hybrid"),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  applicationMethod: z.enum(["direct", "external", "linkedin"]).default("direct"),
  externalApplyUrl: z.string().max(500).nullable().optional(),
  sponsorshipDeclared: z.enum(["yes", "no", "not_verified", "unknown"]).default("unknown"),
  sponsorshipNote: z.string().max(400).nullable().optional(),
  isSponsoredListing: z.boolean().optional().default(false),
}).refine(
  (data) =>
    data.salaryMin == null ||
    data.salaryMax == null ||
    data.salaryMax >= data.salaryMin,
  {
    message: "Maximum salary/rate must be greater than or equal to minimum.",
    path: ["salaryMax"],
  }
);

export interface JobMatchBreakdown {
  matchScore: number;
  skillsScore: number;
  experienceScore: number;
  qualificationScore: number;
  directionScore: number;
  verdict: "strong_match" | "potential_match" | "weak_match";
  advice: string;
  matchedSkills: string[];
  missingSkills: string[];
  sponsorshipNote: string | null;
}

/**
 * Deterministic, explainable job compatibility calculator grounded strictly in
 * the user's saved Career Profile data and the vacancy requirements.
 */
export function computeDeterministicJobMatch(input: {
  profileSkills: string[];
  profileRoles: string[];
  profileQualifications: string[];
  profileIndustry?: string | null;
  profileText: string;
  vacancyTitle: string;
  vacancyIndustry: string;
  vacancySkills: string[];
  vacancyQualifications: string[];
  vacancyDescription: string;
  sponsorshipStatus: string;
}): JobMatchBreakdown {
  const norm = (s: string) => s.toLowerCase().trim();
  const profileSkillsNorm = input.profileSkills.map(norm);
  const profileCorpus = norm(
    [input.profileText, ...input.profileRoles, ...input.profileSkills, ...input.profileQualifications].join(" ")
  );

  // 1. Skills alignment
  const reqSkills = input.vacancySkills.filter((s) => s.trim().length > 0);
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of reqSkills) {
    const s = norm(skill);
    if (profileSkillsNorm.some((ps) => ps.includes(s) || s.includes(ps)) || profileCorpus.includes(s)) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const skillsScore =
    reqSkills.length === 0
      ? Math.min(80, profileSkillsNorm.length > 0 ? 70 : 40)
      : Math.round((matchedSkills.length / reqSkills.length) * 100);

  // 2. Experience alignment (title & keyword overlap)
  const titleTokens = norm(input.vacancyTitle)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);
  const matchedTitleTokens = titleTokens.filter((t) => profileCorpus.includes(t));
  const experienceScore =
    input.profileRoles.length === 0
      ? 30
      : Math.min(
          100,
          45 + Math.round((matchedTitleTokens.length / Math.max(1, titleTokens.length)) * 55)
        );

  // 3. Qualification alignment
  const reqQuals = input.vacancyQualifications.filter((q) => q.trim().length > 0);
  let qualificationScore = input.profileQualifications.length > 0 ? 78 : 50;
  if (reqQuals.length > 0) {
    const hitCount = reqQuals.filter((q) => {
      const words = norm(q).split(/[^a-z0-9]+/).filter((w) => w.length > 3);
      return words.some((w) => profileCorpus.includes(w));
    }).length;
    qualificationScore = Math.max(35, Math.round((hitCount / reqQuals.length) * 100));
  }

  // 4. Career direction alignment
  const industryMatch =
    Boolean(input.profileIndustry) &&
    norm(input.vacancyIndustry).includes(norm(input.profileIndustry!));
  const directionScore = Math.min(
    100,
    (industryMatch ? 82 : 58) + (matchedTitleTokens.length > 0 ? 12 : 0)
  );

  const matchScore = Math.round(
    skillsScore * 0.4 + experienceScore * 0.3 + qualificationScore * 0.15 + directionScore * 0.15
  );

  let verdict: JobMatchBreakdown["verdict"] = "weak_match";
  let advice =
    "This vacancy has limited alignment with your current saved experience. You may want to explore closer roles or build targeted evidence first.";

  if (matchScore >= 72) {
    verdict = "strong_match";
    advice =
      "This vacancy closely matches your experience and existing skills. Your profile supports most of the listed requirements — consider tailoring a CV and applying.";
  } else if (matchScore >= 48) {
    verdict = "potential_match";
    advice =
      "This position aligns reasonably with your career direction, though a few required skills are not clearly evidenced yet. Address those gaps honestly before applying.";
  }

  const sponsorshipNote =
    input.sponsorshipStatus === "verified_sponsor"
      ? "Verified against sponsor records. Confirm that this specific role independently meets applicable visa/salary criteria."
      : input.sponsorshipStatus === "employer_reported"
        ? "Employer reports holding a sponsor licence (not independently verified). Verify eligibility before applying."
        : "No verified UK Skilled Worker sponsorship status recorded for this employer.";

  return {
    matchScore,
    skillsScore,
    experienceScore,
    qualificationScore,
    directionScore,
    verdict,
    advice,
    matchedSkills,
    missingSkills,
    sponsorshipNote,
  };
}
