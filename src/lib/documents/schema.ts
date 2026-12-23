import type { ResumeSectionType, TemplateId } from "@/types/domain";
import type { RegionConfig } from "@/lib/regional/regions";

export interface ResumeStyleOptions {
  accentColor: string;
  fontScale: "compact" | "standard" | "relaxed";
  showSectionDividers: boolean;
}

export interface ResolvedResumeSection {
  id: string;
  sectionType: ResumeSectionType;
  heading: string;
  isVisible: boolean;
  sortOrder: number;
  content: Record<string, unknown>;
}

/**
 * Canonical document AST shared across the live HTML preview,
 * @react-pdf/renderer PDF exporter, and semantic DOCX exporter.
 */
export interface ResumeDocumentAST {
  meta: {
    resumeId: string;
    versionNumber: number;
    templateId: TemplateId;
    paperSize: RegionConfig["paperSize"];
    docTerm: RegionConfig["docTerm"];
    dateFormat: RegionConfig["dateFormat"];
    styleOptions: ResumeStyleOptions;
  };
  contact: {
    fullName: string;
    headline?: string;
    email?: string;
    phone?: string;
    location?: string;
    links: Array<{ label: string; url: string }>;
  };
  sections: ResolvedResumeSection[];
}

export interface TemplateMetadata {
  id: TemplateId;
  name: string;
  description: string;
  bestFor: string;
  accentDefault: string;
  fontStyle: "Sans-serif" | "Serif";
  mvpEnabled: boolean;
  highlights: string[];
}

export const TEMPLATE_REGISTRY: TemplateMetadata[] = [
  {
    id: "corporate_ats",
    name: "Corporate ATS",
    description:
      "Clean single-column structure engineered for reliable parsing across enterprise ATS systems.",
    bestFor: "Corporate, operations, finance & general roles",
    accentDefault: "#174C3C",
    fontStyle: "Sans-serif",
    mvpEnabled: true,
    highlights: ["Single-column reading order", "Bold accent header rule", "High scannability"],
  },
  {
    id: "professional_classic",
    name: "Professional Classic",
    description:
      "Balanced traditional serif layout suited to UK, executive, legal, and public-sector roles.",
    bestFor: "Public sector, legal, consulting & senior leadership",
    accentDefault: "#1F3A32",
    fontStyle: "Serif",
    mvpEnabled: true,
    highlights: ["Centered formal header", "Classic serif typography", "Timeless dividers"],
  },
  {
    id: "modern_minimal",
    name: "Modern Minimal",
    description:
      "Generous whitespace and restrained typography for product, design-adjacent, and commercial roles.",
    bestFor: "Product, marketing, SaaS & commercial roles",
    accentDefault: "#2F8F6B",
    fontStyle: "Sans-serif",
    mvpEnabled: true,
    highlights: ["Airy margins & spacing", "Subtle hairline rules", "Calm editorial hierarchy"],
  },
  {
    id: "technical_professional",
    name: "Technical Professional",
    description:
      "Sharp, compact layout designed to foreground technical stacks, systems impact, and shipped projects.",
    bestFor: "Software engineering, IT, data & cybersecurity",
    accentDefault: "#174C3C",
    fontStyle: "Sans-serif",
    mvpEnabled: true,
    highlights: ["Left-bar section headings", "Compact dense readability", "Tech stack clarity"],
  },
  {
    id: "graduate_entry",
    name: "Graduate / Entry-Level",
    description:
      "Approachable layout with a soft header band that elevates education, projects, and transferable strengths.",
    bestFor: "Graduates, interns, entry-level & career changers",
    accentDefault: "#216B4F",
    fontStyle: "Sans-serif",
    mvpEnabled: true,
    highlights: ["Tinted header band", "Education & projects first", "Transferable-skill friendly"],
  },
];

export function getTemplateMetadata(id: TemplateId): TemplateMetadata {
  return TEMPLATE_REGISTRY.find((t) => t.id === id) ?? TEMPLATE_REGISTRY[0]!;
}
