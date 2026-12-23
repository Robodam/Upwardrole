import type { RegionConfig } from "@/lib/regional/regions";
import type {
  ResumeDocumentAST,
  ResumeStyleOptions,
} from "@/lib/documents/schema";
import type { ResumeSectionType, TemplateId } from "@/types/domain";

export interface ContactSectionContent {
  fullName: string;
  headline?: string;
  email?: string;
  phone?: string;
  location?: string;
  links: Array<{ label: string; url: string }>;
}

export interface SummarySectionContent {
  text: string;
}

export interface ExperienceItem {
  title: string;
  employer: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  bullets: string[];
}

export interface SkillsGroup {
  label: string;
  items: string[];
}

export interface EducationItem {
  qualification: string;
  institution: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  grade?: string;
  highlights: string[];
}

export interface CertificationItem {
  name: string;
  issuer?: string;
  issueDate?: string;
}

export interface ProjectItem {
  name: string;
  role?: string;
  summary?: string;
  url?: string;
  technologies: string[];
  highlights: string[];
}

export interface VolunteeringItem {
  role: string;
  organisation: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  highlights: string[];
}

export interface ResumeRowLike {
  id: string;
  version_number: number;
  title: string;
  template_id: string;
  target_region: string;
  region_snapshot: Partial<RegionConfig> | null;
  style_options: Partial<ResumeStyleOptions> | null;
}

export interface ResumeSectionRowLike {
  id: string;
  section_type: string;
  heading: string;
  content: Record<string, unknown> | null;
  sort_order: number;
  is_visible: boolean;
}

const MONTH_ABBR = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatResumeDate(
  isoDate: string | null | undefined,
  format: RegionConfig["dateFormat"] = "MMM YYYY"
): string {
  if (!isoDate) return "";
  const match = isoDate.match(/^(\d{4})-(\d{2})/);
  if (!match) return isoDate;
  const year = match[1] ?? "";
  const monthIdx = Number(match[2]) - 1;
  const monthNum = match[2] ?? "";
  const monthName = MONTH_ABBR[monthIdx] ?? monthNum;

  if (format === "MM/YYYY") return `${monthNum}/${year}`;
  if (format === "YYYY-MM") return `${year}-${monthNum}`;
  return `${monthName} ${year}`;
}

export function formatDateRange(
  startDate: string | undefined,
  endDate: string | undefined,
  isCurrent: boolean | undefined,
  format: RegionConfig["dateFormat"]
): string {
  const start = formatResumeDate(startDate, format);
  const end = isCurrent ? "Present" : formatResumeDate(endDate, format);
  if (start && end) return `${start} – ${end}`;
  return start || end || "";
}

export const DEFAULT_STYLE_OPTIONS: ResumeStyleOptions = {
  accentColor: "#174C3C",
  fontScale: "standard",
  showSectionDividers: true,
};

export function buildResumeAstFromRows(
  resume: ResumeRowLike,
  sections: ResumeSectionRowLike[],
  fallbackRegion: RegionConfig
): ResumeDocumentAST {
  const snapshot = resume.region_snapshot ?? {};
  const styleOptions: ResumeStyleOptions = {
    accentColor: resume.style_options?.accentColor || DEFAULT_STYLE_OPTIONS.accentColor,
    fontScale: resume.style_options?.fontScale || DEFAULT_STYLE_OPTIONS.fontScale,
    showSectionDividers:
      resume.style_options?.showSectionDividers ??
      DEFAULT_STYLE_OPTIONS.showSectionDividers,
  };

  const sorted = [...sections].sort((a, b) => a.sort_order - b.sort_order);
  const contactRow = sorted.find((s) => s.section_type === "contact");
  const contactRaw = (contactRow?.content ?? {}) as Partial<ContactSectionContent>;

  return {
    meta: {
      resumeId: resume.id,
      versionNumber: resume.version_number,
      templateId: (resume.template_id || "corporate_ats") as TemplateId,
      paperSize: (snapshot.paperSize || fallbackRegion.paperSize) as RegionConfig["paperSize"],
      docTerm: (snapshot.docTerm || fallbackRegion.docTerm) as RegionConfig["docTerm"],
      dateFormat: (snapshot.dateFormat || fallbackRegion.dateFormat) as RegionConfig["dateFormat"],
      styleOptions,
    },
    contact: {
      fullName: String(contactRaw.fullName || "Your Name"),
      headline: contactRaw.headline ? String(contactRaw.headline) : undefined,
      email: contactRaw.email ? String(contactRaw.email) : undefined,
      phone: contactRaw.phone ? String(contactRaw.phone) : undefined,
      location: contactRaw.location ? String(contactRaw.location) : undefined,
      links: Array.isArray(contactRaw.links)
        ? contactRaw.links.filter((l) => l && typeof l.url === "string" && l.url.trim())
        : [],
    },
    sections: sorted
      .filter((s) => s.section_type !== "contact" && s.is_visible)
      .map((s) => ({
        id: s.id,
        sectionType: s.section_type as ResumeSectionType,
        heading: s.heading,
        isVisible: s.is_visible,
        sortOrder: s.sort_order,
        content: s.content ?? {},
      })),
  };
}

export function extractPlainTextFromAst(ast: ResumeDocumentAST): string {
  const parts: string[] = [
    ast.contact.fullName,
    ast.contact.headline ?? "",
    ast.contact.email ?? "",
    ast.contact.phone ?? "",
    ast.contact.location ?? "",
  ];

  for (const section of ast.sections) {
    parts.push(section.heading);
    const c = section.content;
    if (typeof c.text === "string") parts.push(c.text);
    if (Array.isArray(c.bullets)) {
      parts.push(...c.bullets.map(String));
    }
    if (Array.isArray(c.items)) {
      for (const item of c.items as Array<Record<string, unknown>>) {
        for (const key of [
          "title",
          "employer",
          "location",
          "qualification",
          "institution",
          "name",
          "issuer",
          "role",
          "organisation",
          "summary",
          "grade",
        ]) {
          if (typeof item[key] === "string") parts.push(item[key] as string);
        }
        if (Array.isArray(item.bullets)) parts.push(...item.bullets.map(String));
        if (Array.isArray(item.highlights)) parts.push(...item.highlights.map(String));
        if (Array.isArray(item.technologies)) parts.push(...item.technologies.map(String));
      }
    }
    if (Array.isArray(c.groups)) {
      for (const g of c.groups as Array<Record<string, unknown>>) {
        if (typeof g.label === "string") parts.push(g.label);
        if (Array.isArray(g.items)) parts.push(...g.items.map(String));
      }
    }
  }

  return parts.filter(Boolean).join("\n");
}

export function getSectionHeadingForRegion(
  type: ResumeSectionType,
  region: RegionConfig
): string {
  switch (type) {
    case "summary":
      return region.terminologyMap.Summary ?? "Professional Summary";
    case "experience":
      return "Experience";
    case "skills":
      return "Skills";
    case "education":
      return "Education";
    case "certifications":
      return "Certifications";
    case "projects":
      return "Projects";
    case "volunteering":
      return "Volunteering";
    case "contact":
      return "Contact";
    default:
      return "Additional Information";
  }
}

export interface ProfileDataForResume {
  fullName: string;
  headline: string;
  professionalSummary: string;
  contactEmail?: string | null;
  phone?: string | null;
  locationDisplay?: string | null;
  linkedinUrl?: string | null;
  portfolioUrl?: string | null;
  experiences: Array<{
    id: string;
    job_title: string;
    employer: string;
    location: string | null;
    start_date: string | null;
    end_date: string | null;
    is_current: boolean;
    responsibilities: string[];
  }>;
  achievements: Array<{
    id: string;
    experience_id: string | null;
    statement: string;
  }>;
  skills: Array<{
    id: string;
    name: string;
    category: string;
  }>;
  education: Array<{
    id: string;
    qualification: string;
    institution: string;
    location: string | null;
    start_date: string | null;
    end_date: string | null;
    grade: string | null;
    highlights: string[];
  }>;
  certifications: Array<{
    id: string;
    name: string;
    issuer: string | null;
    issue_date: string | null;
  }>;
  projects: Array<{
    id: string;
    name: string;
    role: string | null;
    summary: string | null;
    url: string | null;
    technologies: string[];
    highlights: string[];
  }>;
  volunteering: Array<{
    id: string;
    role: string;
    organisation: string;
    start_date: string | null;
    end_date: string | null;
    is_current: boolean;
    highlights: string[];
  }>;
}

export function buildInitialSectionsFromProfile(
  profile: ProfileDataForResume,
  region: RegionConfig
): Array<{
  section_type: ResumeSectionType;
  heading: string;
  content: Record<string, unknown>;
  sort_order: number;
  is_visible: boolean;
  source_refs: Array<{ entityType: string; entityId: string }>;
}> {
  const links: Array<{ label: string; url: string }> = [];
  if (profile.linkedinUrl?.trim()) links.push({ label: "LinkedIn", url: profile.linkedinUrl.trim() });
  if (profile.portfolioUrl?.trim()) links.push({ label: "Portfolio", url: profile.portfolioUrl.trim() });

  const sectionMap = new Map<
    ResumeSectionType,
    {
      content: Record<string, unknown>;
      source_refs: Array<{ entityType: string; entityId: string }>;
    }
  >();

  sectionMap.set("contact", {
    content: {
      fullName: profile.fullName || "Your Name",
      headline: profile.headline || "",
      email: profile.contactEmail || "",
      phone: profile.phone || "",
      location: profile.locationDisplay || "",
      links,
    },
    source_refs: [],
  });

  if (profile.professionalSummary?.trim()) {
    sectionMap.set("summary", {
      content: { text: profile.professionalSummary.trim() },
      source_refs: [],
    });
  } else {
    sectionMap.set("summary", {
      content: { text: "" },
      source_refs: [],
    });
  }

  // Group achievements attached to experiences alongside their role bullets
  const achByExp = new Map<string, string[]>();
  const orphanAch: string[] = [];
  for (const a of profile.achievements) {
    if (a.experience_id) {
      const list = achByExp.get(a.experience_id) ?? [];
      list.push(a.statement);
      achByExp.set(a.experience_id, list);
    } else {
      orphanAch.push(a.statement);
    }
  }

  const expItems: ExperienceItem[] = profile.experiences.map((e, idx) => ({
    title: e.job_title,
    employer: e.employer,
    location: e.location ?? undefined,
    startDate: e.start_date ?? undefined,
    endDate: e.end_date ?? undefined,
    isCurrent: e.is_current,
    bullets: [
      ...(e.responsibilities ?? []),
      ...(achByExp.get(e.id) ?? []),
      ...(idx === 0 ? orphanAch : []),
    ],
  }));

  sectionMap.set("experience", {
    content: { items: expItems },
    source_refs: profile.experiences.map((e) => ({
      entityType: "experience",
      entityId: e.id,
    })),
  });

  // Group skills by category cleanly
  const skillBuckets = new Map<string, string[]>();
  for (const s of profile.skills) {
    const label =
      s.category === "technical"
        ? "Technical Skills"
        : s.category === "transferable"
          ? "Transferable Skills"
          : s.category === "tool"
            ? "Tools & Platforms"
            : s.category === "language"
              ? "Languages"
              : "Core Strengths";
    const list = skillBuckets.get(label) ?? [];
    list.push(s.name);
    skillBuckets.set(label, list);
  }

  sectionMap.set("skills", {
    content: {
      groups: Array.from(skillBuckets.entries()).map(([label, items]) => ({
        label,
        items,
      })),
    },
    source_refs: profile.skills.map((s) => ({
      entityType: "skill",
      entityId: s.id,
    })),
  });

  sectionMap.set("education", {
    content: {
      items: profile.education.map((ed) => ({
        qualification: ed.qualification,
        institution: ed.institution,
        location: ed.location ?? undefined,
        startDate: ed.start_date ?? undefined,
        endDate: ed.end_date ?? undefined,
        grade: ed.grade ?? undefined,
        highlights: ed.highlights ?? [],
      })),
    },
    source_refs: profile.education.map((ed) => ({
      entityType: "education",
      entityId: ed.id,
    })),
  });

  if (profile.certifications.length > 0) {
    sectionMap.set("certifications", {
      content: {
        items: profile.certifications.map((c) => ({
          name: c.name,
          issuer: c.issuer ?? undefined,
          issueDate: c.issue_date ?? undefined,
        })),
      },
      source_refs: profile.certifications.map((c) => ({
        entityType: "certification",
        entityId: c.id,
      })),
    });
  }

  if (profile.projects.length > 0) {
    sectionMap.set("projects", {
      content: {
        items: profile.projects.map((p) => ({
          name: p.name,
          role: p.role ?? undefined,
          summary: p.summary ?? undefined,
          url: p.url ?? undefined,
          technologies: p.technologies ?? [],
          highlights: p.highlights ?? [],
        })),
      },
      source_refs: profile.projects.map((p) => ({
        entityType: "project",
        entityId: p.id,
      })),
    });
  }

  if (profile.volunteering.length > 0) {
    sectionMap.set("volunteering", {
      content: {
        items: profile.volunteering.map((v) => ({
          role: v.role,
          organisation: v.organisation,
          startDate: v.start_date ?? undefined,
          endDate: v.end_date ?? undefined,
          isCurrent: v.is_current,
          highlights: v.highlights ?? [],
        })),
      },
      source_refs: profile.volunteering.map((v) => ({
        entityType: "volunteering",
        entityId: v.id,
      })),
    });
  }

  const orderedTypes = region.defaultSectionOrder.filter((t) => sectionMap.has(t));
  return orderedTypes.map((type, idx) => {
    const entry = sectionMap.get(type)!;
    return {
      section_type: type,
      heading: getSectionHeadingForRegion(type, region),
      content: entry.content,
      sort_order: idx,
      is_visible: true,
      source_refs: entry.source_refs,
    };
  });
}
