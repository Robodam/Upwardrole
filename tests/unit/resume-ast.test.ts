import { describe, expect, it } from "vitest";
import {
  buildInitialSectionsFromProfile,
  extractPlainTextFromAst,
  formatDateRange,
  formatResumeDate,
  buildResumeAstFromRows,
} from "@/lib/documents/ast";
import { REGION_CONFIGS } from "@/lib/regional/regions";

describe("Resume Document AST & Date Formatting", () => {
  it("formats dates according to regional convention", () => {
    expect(formatResumeDate("2024-03-01", "MMM YYYY")).toBe("Mar 2024");
    expect(formatResumeDate("2024-03-01", "MM/YYYY")).toBe("03/2024");
    expect(formatResumeDate("2024-03-01", "YYYY-MM")).toBe("2024-03");
    expect(formatDateRange("2022-01-01", undefined, true, "MMM YYYY")).toBe(
      "Jan 2022 – Present"
    );
  });

  it("builds initial sections following target region order and extracts text", () => {
    const sections = buildInitialSectionsFromProfile(
      {
        fullName: "Grace Okafor",
        headline: "Operations Analyst",
        professionalSummary: "Detail-focused analyst relocating from the UK to Canada.",
        contactEmail: "grace@example.com",
        locationDisplay: "London, UK",
        experiences: [
          {
            id: "11111111-1111-1111-1111-111111111111",
            job_title: "Analyst",
            employer: "Northbridge",
            location: "London",
            start_date: "2022-01-01",
            end_date: null,
            is_current: true,
            responsibilities: ["Automated weekly KPI dashboards."],
          },
        ],
        achievements: [
          {
            id: "22222222-2222-2222-2222-222222222222",
            experience_id: "11111111-1111-1111-1111-111111111111",
            statement: "Cut reporting prep time by 3 hours per week.",
          },
        ],
        skills: [
          { id: "33333333-3333-3333-3333-333333333333", name: "SQL", category: "technical" },
        ],
        education: [],
        certifications: [],
        projects: [],
        volunteering: [],
      },
      REGION_CONFIGS.CA
    );

    const ast = buildResumeAstFromRows(
      {
        id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
        version_number: 1,
        title: "Ops Analyst Resume",
        template_id: "corporate_ats",
        target_region: "CA",
        region_snapshot: REGION_CONFIGS.CA,
        style_options: null,
      },
      sections.map((s, idx) => ({ ...s, id: `sec-${idx}` })),
      REGION_CONFIGS.CA
    );

    expect(ast.meta.paperSize).toBe("LETTER");
    expect(ast.meta.docTerm).toBe("Resume");
    expect(ast.contact.fullName).toBe("Grace Okafor");
    const plain = extractPlainTextFromAst(ast);
    expect(plain).toContain("Automated weekly KPI dashboards.");
    expect(plain).toContain("Cut reporting prep time by 3 hours per week.");
    expect(plain).toContain("SQL");
  });
});
