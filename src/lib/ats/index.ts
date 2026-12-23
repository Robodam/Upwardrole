import type { RegionConfig } from "@/lib/regional/regions";

export interface DeterministicAtsInput {
  resumeText: string;
  sectionTypesPresent: string[];
  hasContactEmail: boolean;
  hasPhoneOrLocation: boolean;
  jdKeywords: string[];
  confirmedProfileText: string;
  region: RegionConfig;
}

export interface MissingKeywordFinding {
  keyword: string;
  status: "supported_in_profile" | "unsupported_gap";
}

export interface DeterministicAtsResult {
  formattingScore: number;
  keywordScore: number;
  contentQualityScore: number;
  matchedKeywords: string[];
  missingKeywords: MissingKeywordFinding[];
  formattingFindings: string[];
  spellingHints: Array<{ found: string; prefer: string }>;
  methodologyVersion: string;
  disclaimer: string;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9+#.\s-]/g, "").trim();
}

export function runDeterministicAtsCheck(
  input: DeterministicAtsInput
): DeterministicAtsResult {
  const resumeNorm = normalizeToken(input.resumeText);
  const profileNorm = normalizeToken(input.confirmedProfileText);

  const uniqueKeywords = Array.from(
    new Set(input.jdKeywords.map(normalizeToken).filter((k) => k.length > 1))
  );

  const matchedKeywords: string[] = [];
  const missingKeywords: MissingKeywordFinding[] = [];

  for (const kw of uniqueKeywords) {
    if (resumeNorm.includes(kw)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push({
        keyword: kw,
        status: profileNorm.includes(kw)
          ? "supported_in_profile"
          : "unsupported_gap",
      });
    }
  }

  const keywordScore =
    uniqueKeywords.length === 0
      ? 100
      : Math.round((matchedKeywords.length / uniqueKeywords.length) * 100);

  const formattingFindings: string[] = [];
  let formattingScore = 100;

  const coreSections = ["summary", "experience", "skills", "education"];
  for (const section of coreSections) {
    if (!input.sectionTypesPresent.includes(section)) {
      formattingScore -= 12;
      formattingFindings.push(`Missing standard "${section}" section.`);
    }
  }
  if (!input.hasContactEmail) {
    formattingScore -= 15;
    formattingFindings.push("Add an email address in the contact header.");
  }
  if (!input.hasPhoneOrLocation) {
    formattingScore -= 8;
    formattingFindings.push("Include at least a city/location or phone number.");
  }

  const spellingHints: Array<{ found: string; prefer: string }> = [];
  if (input.region.spellingDictionary) {
    for (const pair of input.region.spellingDictionary) {
      const re = new RegExp(`\\b${pair.avoid}\\b`, "i");
      if (re.test(input.resumeText)) {
        spellingHints.push({ found: pair.avoid, prefer: pair.prefer });
      }
    }
  }

  let contentQualityScore = 100 - Math.min(spellingHints.length * 4, 20);
  if (input.resumeText.trim().length < 250) {
    contentQualityScore -= 25;
  }

  return {
    formattingScore: Math.max(0, formattingScore),
    keywordScore,
    contentQualityScore: Math.max(0, contentQualityScore),
    matchedKeywords,
    missingKeywords,
    formattingFindings,
    spellingHints,
    methodologyVersion: "v1.0-deterministic",
    disclaimer:
      "ATS estimates help identify structure and alignment gaps. They do not guarantee compatibility with every employer ATS or hiring outcome.",
  };
}
