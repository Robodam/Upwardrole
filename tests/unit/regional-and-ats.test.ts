import { describe, expect, it } from "vitest";
import { REGION_CONFIGS, REGION_LIST, resolveRegionConfig } from "@/lib/regional/regions";
import { runDeterministicAtsCheck } from "@/lib/ats";

describe("Regional Resume Engine", () => {
  it("supports all 9 required initial regions", () => {
    expect(REGION_LIST).toHaveLength(9);
    const codes = REGION_LIST.map((r) => r.code).sort();
    expect(codes).toEqual(["AU", "CA", "DE", "FR", "GB", "IE", "NG", "NL", "US"]);
  });

  it("uses CV for GB and Resume for US/CA", () => {
    expect(REGION_CONFIGS.GB.docTerm).toBe("CV");
    expect(REGION_CONFIGS.US.docTerm).toBe("Resume");
    expect(REGION_CONFIGS.CA.docTerm).toBe("Resume");
  });

  it("applies per-application overrides without mutating base config", () => {
    const overridden = resolveRegionConfig("GB", {
      paperSize: "LETTER",
      docTerm: "Resume",
    });
    expect(overridden.paperSize).toBe("LETTER");
    expect(overridden.docTerm).toBe("Resume");
    expect(REGION_CONFIGS.GB.paperSize).toBe("A4");
    expect(REGION_CONFIGS.GB.docTerm).toBe("CV");
  });
});

describe("Deterministic ATS Checker", () => {
  it("separates supported missing keywords from unsupported gaps", () => {
    const result = runDeterministicAtsCheck({
      resumeText:
        "Experienced customer support specialist focused on ticketing systems and clear documentation.",
      sectionTypesPresent: ["summary", "experience", "skills", "education"],
      hasContactEmail: true,
      hasPhoneOrLocation: true,
      jdKeywords: ["customer support", "sql", "kubernetes"],
      confirmedProfileText: "Built SQL reporting queries and led customer support queues.",
      region: REGION_CONFIGS.GB,
    });

    expect(result.matchedKeywords).toContain("customer support");
    expect(result.missingKeywords).toEqual([
      { keyword: "sql", status: "supported_in_profile" },
      { keyword: "kubernetes", status: "unsupported_gap" },
    ]);
    expect(result.formattingScore).toBe(100);
    expect(result.keywordScore).toBe(33);
  });

  it("flags US spellings on en-GB CVs", () => {
    const result = runDeterministicAtsCheck({
      resumeText: "Helped optimize organization workflow and color consistency across the program.",
      sectionTypesPresent: ["summary", "experience", "skills", "education"],
      hasContactEmail: true,
      hasPhoneOrLocation: true,
      jdKeywords: [],
      confirmedProfileText: "",
      region: REGION_CONFIGS.GB,
    });

    expect(result.spellingHints.map((s) => s.found)).toEqual([
      "optimize",
      "organization",
      "program",
      "color",
    ]);
  });
});
