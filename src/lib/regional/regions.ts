import type { RegionCode, ResumeSectionType, TemplateId } from "@/types/domain";

export interface RegionConfig {
  code: RegionCode;
  name: string;
  docTerm: "CV" | "Resume";
  spellingLocale: "en-GB" | "en-US" | "en-CA" | "en-AU" | "de-DE" | "fr-FR" | "nl-NL";
  paperSize: "A4" | "LETTER";
  dateFormat: "MMM YYYY" | "MM/YYYY" | "YYYY-MM";
  recommendedPages: { entry: number; experienced: number };
  includePhotoDefault: boolean;
  includePhotoGuidance: string;
  includePersonalDetailsGuidance: {
    dateOfBirth: "avoid" | "optional" | "common";
    maritalStatus: "avoid" | "optional";
    nationality: "avoid" | "optional";
    fullAddress: "city_only" | "full_optional";
    referencesLine: "omit" | "available_on_request_optional";
  };
  defaultSectionOrder: ResumeSectionType[];
  recommendedTemplates: TemplateId[];
  terminologyMap: Record<string, string>;
  spellingDictionary?: Array<{ prefer: string; avoid: string }>;
  languageNote?: string;
}

const DEFAULT_ORDER: ResumeSectionType[] = [
  "contact",
  "summary",
  "experience",
  "skills",
  "education",
  "certifications",
  "projects",
  "volunteering",
];

const EN_GB_SPELLING: Array<{ prefer: string; avoid: string }> = [
  { prefer: "optimise", avoid: "optimize" },
  { prefer: "organisation", avoid: "organization" },
  { prefer: "programme", avoid: "program" },
  { prefer: "analyse", avoid: "analyze" },
  { prefer: "recognise", avoid: "recognize" },
  { prefer: "colour", avoid: "color" },
  { prefer: "centre", avoid: "center" },
];

const EN_US_SPELLING: Array<{ prefer: string; avoid: string }> = [
  { prefer: "optimize", avoid: "optimise" },
  { prefer: "organization", avoid: "organisation" },
  { prefer: "program", avoid: "programme" },
  { prefer: "analyze", avoid: "analyse" },
  { prefer: "recognize", avoid: "recognise" },
  { prefer: "color", avoid: "colour" },
  { prefer: "center", avoid: "centre" },
];

export const REGION_CONFIGS: Record<RegionCode, RegionConfig> = {
  GB: {
    code: "GB",
    name: "United Kingdom",
    docTerm: "CV",
    spellingLocale: "en-GB",
    paperSize: "A4",
    dateFormat: "MMM YYYY",
    recommendedPages: { entry: 2, experienced: 2 },
    includePhotoDefault: false,
    includePhotoGuidance: "Avoid photos on standard UK CVs.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "avoid",
      maritalStatus: "avoid",
      nationality: "avoid",
      fullAddress: "city_only",
      referencesLine: "available_on_request_optional",
    },
    defaultSectionOrder: DEFAULT_ORDER,
    recommendedTemplates: ["corporate_ats", "professional_classic", "modern_minimal"],
    terminologyMap: { Resume: "CV", Summary: "Personal Profile" },
    spellingDictionary: EN_GB_SPELLING,
  },
  US: {
    code: "US",
    name: "United States",
    docTerm: "Resume",
    spellingLocale: "en-US",
    paperSize: "LETTER",
    dateFormat: "MMM YYYY",
    recommendedPages: { entry: 1, experienced: 2 },
    includePhotoDefault: false,
    includePhotoGuidance: "Do not include a photo, date of birth, or marital status.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "avoid",
      maritalStatus: "avoid",
      nationality: "avoid",
      fullAddress: "city_only",
      referencesLine: "omit",
    },
    defaultSectionOrder: DEFAULT_ORDER,
    recommendedTemplates: ["corporate_ats", "modern_minimal", "technical_professional"],
    terminologyMap: { CV: "Resume", "Personal Profile": "Professional Summary" },
    spellingDictionary: EN_US_SPELLING,
  },
  CA: {
    code: "CA",
    name: "Canada",
    docTerm: "Resume",
    spellingLocale: "en-CA",
    paperSize: "LETTER",
    dateFormat: "MMM YYYY",
    recommendedPages: { entry: 1, experienced: 2 },
    includePhotoDefault: false,
    includePhotoGuidance: "Avoid photos and demographic details on Canadian resumes.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "avoid",
      maritalStatus: "avoid",
      nationality: "avoid",
      fullAddress: "city_only",
      referencesLine: "omit",
    },
    defaultSectionOrder: DEFAULT_ORDER,
    recommendedTemplates: ["corporate_ats", "professional_classic", "modern_minimal"],
    terminologyMap: { CV: "Resume", "Personal Profile": "Professional Summary" },
    spellingDictionary: [
      { prefer: "centre", avoid: "center" },
      { prefer: "analyse", avoid: "analyze" },
      { prefer: "colour", avoid: "color" },
    ],
    languageNote: "Roles in Quebec or federal agencies may expect bilingual details.",
  },
  AU: {
    code: "AU",
    name: "Australia",
    docTerm: "Resume",
    spellingLocale: "en-AU",
    paperSize: "A4",
    dateFormat: "MMM YYYY",
    recommendedPages: { entry: 2, experienced: 3 },
    includePhotoDefault: false,
    includePhotoGuidance: "Photos and dates of birth are typically omitted.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "avoid",
      maritalStatus: "avoid",
      nationality: "avoid",
      fullAddress: "city_only",
      referencesLine: "available_on_request_optional",
    },
    defaultSectionOrder: DEFAULT_ORDER,
    recommendedTemplates: ["corporate_ats", "professional_classic", "modern_minimal"],
    terminologyMap: { CV: "Resume", Summary: "Career Summary" },
    spellingDictionary: EN_GB_SPELLING,
  },
  IE: {
    code: "IE",
    name: "Ireland",
    docTerm: "CV",
    spellingLocale: "en-GB",
    paperSize: "A4",
    dateFormat: "MMM YYYY",
    recommendedPages: { entry: 2, experienced: 2 },
    includePhotoDefault: false,
    includePhotoGuidance: "Follows UK-style CV norms: omit photo and date of birth.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "avoid",
      maritalStatus: "avoid",
      nationality: "avoid",
      fullAddress: "city_only",
      referencesLine: "available_on_request_optional",
    },
    defaultSectionOrder: DEFAULT_ORDER,
    recommendedTemplates: ["corporate_ats", "professional_classic", "modern_minimal"],
    terminologyMap: { Resume: "CV", Summary: "Personal Profile" },
    spellingDictionary: EN_GB_SPELLING,
  },
  NG: {
    code: "NG",
    name: "Nigeria",
    docTerm: "CV",
    spellingLocale: "en-GB",
    paperSize: "A4",
    dateFormat: "MMM YYYY",
    recommendedPages: { entry: 2, experienced: 3 },
    includePhotoDefault: false,
    includePhotoGuidance:
      "Modern corporate roles favour concise ATS CVs without photos or sensitive personal details unless requested.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "optional",
      maritalStatus: "avoid",
      nationality: "optional",
      fullAddress: "city_only",
      referencesLine: "available_on_request_optional",
    },
    defaultSectionOrder: DEFAULT_ORDER,
    recommendedTemplates: ["corporate_ats", "professional_classic", "graduate_entry"],
    terminologyMap: { Resume: "CV", Summary: "Career Objective" },
    spellingDictionary: EN_GB_SPELLING,
  },
  DE: {
    code: "DE",
    name: "Germany",
    docTerm: "CV",
    spellingLocale: "en-GB",
    paperSize: "A4",
    dateFormat: "MM/YYYY",
    recommendedPages: { entry: 2, experienced: 3 },
    includePhotoDefault: false,
    includePhotoGuidance:
      "Photos are traditionally optional on German Lebensläufe, and often omitted for international employers.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "optional",
      maritalStatus: "avoid",
      nationality: "optional",
      fullAddress: "full_optional",
      referencesLine: "omit",
    },
    defaultSectionOrder: [
      "contact",
      "summary",
      "experience",
      "education",
      "certifications",
      "skills",
      "projects",
      "volunteering",
    ],
    recommendedTemplates: ["professional_classic", "corporate_ats", "modern_minimal"],
    terminologyMap: { Resume: "CV", Summary: "Profile" },
    languageNote: "Month-level dates (MM/YYYY) help present a clear timeline.",
  },
  FR: {
    code: "FR",
    name: "France",
    docTerm: "CV",
    spellingLocale: "en-GB",
    paperSize: "A4",
    dateFormat: "MM/YYYY",
    recommendedPages: { entry: 1, experienced: 2 },
    includePhotoDefault: false,
    includePhotoGuidance:
      "Photos are optional and depend on the sector; omit if unsure or applying to international teams.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "avoid",
      maritalStatus: "avoid",
      nationality: "optional",
      fullAddress: "city_only",
      referencesLine: "omit",
    },
    defaultSectionOrder: [
      "contact",
      "summary",
      "experience",
      "education",
      "skills",
      "certifications",
      "projects",
      "volunteering",
    ],
    recommendedTemplates: ["modern_minimal", "professional_classic", "corporate_ats"],
    terminologyMap: { Resume: "CV", Summary: "Profile" },
    languageNote: "Concise 1-page CVs are common for early and mid-career roles.",
  },
  NL: {
    code: "NL",
    name: "Netherlands",
    docTerm: "CV",
    spellingLocale: "en-GB",
    paperSize: "A4",
    dateFormat: "MMM YYYY",
    recommendedPages: { entry: 1, experienced: 2 },
    includePhotoDefault: false,
    includePhotoGuidance:
      "Photos are optional in the Netherlands and commonly omitted by international employers.",
    includePersonalDetailsGuidance: {
      dateOfBirth: "avoid",
      maritalStatus: "avoid",
      nationality: "avoid",
      fullAddress: "city_only",
      referencesLine: "omit",
    },
    defaultSectionOrder: DEFAULT_ORDER,
    recommendedTemplates: ["modern_minimal", "corporate_ats", "professional_classic"],
    terminologyMap: { Resume: "CV", Summary: "Profile" },
    languageNote: "Clearly list language proficiency levels when relevant.",
  },
};

export const REGION_LIST: RegionConfig[] = Object.values(REGION_CONFIGS);

export function resolveRegionConfig(
  region: RegionCode,
  overrides?: Partial<RegionConfig>
): RegionConfig {
  const base = REGION_CONFIGS[region];
  if (!overrides) return base;
  return {
    ...base,
    ...overrides,
    includePersonalDetailsGuidance: {
      ...base.includePersonalDetailsGuidance,
      ...(overrides.includePersonalDetailsGuidance ?? {}),
    },
    recommendedPages: {
      ...base.recommendedPages,
      ...(overrides.recommendedPages ?? {}),
    },
    terminologyMap: {
      ...base.terminologyMap,
      ...(overrides.terminologyMap ?? {}),
    },
  };
}
