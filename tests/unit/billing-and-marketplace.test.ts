import { describe, expect, it } from "vitest";
import { findCatalogItem, formatMoneyMinor } from "@/lib/billing/catalog";
import {
  computeDeterministicJobMatch,
  createVacancySchema,
} from "@/lib/marketplace/schemas";

describe("Billing Catalog", () => {
  it("resolves monthly/annual plans and add-on credit packs", () => {
    const proAnnual = findCatalogItem("pro_annual");
    expect(proAnnual?.kind).toBe("plan");
    expect(proAnnual?.amountGbpPence).toBe(9588);

    const credits = findCatalogItem("credits_50");
    expect(credits?.kind).toBe("addon");
    expect(formatMoneyMinor(499, "GBP")).toBe("£4.99");
  });

  it("returns null for unknown product codes", () => {
    expect(findCatalogItem("fake_free_hack")).toBeNull();
  });
});

describe("Deterministic Job Match Engine", () => {
  it("scores strong match honestly when skills and role align", () => {
    const res = computeDeterministicJobMatch({
      profileSkills: ["SQL", "Zendesk", "SLA Management"],
      profileRoles: ["Customer Operations Analyst"],
      profileQualifications: ["BSc Business Management"],
      profileIndustry: "Technology",
      profileText: "Led SQL reporting and customer operations workflows in SaaS.",
      vacancyTitle: "Operations Analyst",
      vacancyIndustry: "Technology",
      vacancySkills: ["SQL", "SLA Management"],
      vacancyQualifications: ["BSc degree"],
      vacancyDescription: "Join our operations team.",
      sponsorshipStatus: "verified_sponsor",
    });

    expect(res.matchScore).toBeGreaterThanOrEqual(72);
    expect(res.verdict).toBe("strong_match");
    expect(res.matchedSkills).toEqual(["SQL", "SLA Management"]);
    expect(res.missingSkills).toHaveLength(0);
    expect(res.sponsorshipNote).toContain("Verified");
  });
});

describe("Vacancy schema validation", () => {
  it("accepts decimal hourly pay rates and rejects max < min", () => {
    const hourlyOk = createVacancySchema.safeParse({
      jobTitle: "Health Care Assistant",
      companyName: "Assisted Lives",
      location: "Bradford BD1 3NU",
      region: "GB",
      workMode: "onsite",
      employmentType: "part_time",
      salaryPeriod: "hourly",
      salaryMin: 11.5,
      salaryMax: 13.2,
      sponsorshipDeclared: "not_verified",
      jobDescription:
        "Driving license and access to your own vehicle is essential. Various shift patterns available.",
    });
    expect(hourlyOk.success).toBe(true);

    const invertedRange = createVacancySchema.safeParse({
      jobTitle: "Health Care Assistant",
      companyName: "Assisted Lives",
      location: "Bradford BD1 3NU",
      salaryMin: 15,
      salaryMax: 11.5,
      jobDescription:
        "Driving license and access to your own vehicle is essential. Various shift patterns available.",
    });
    expect(invertedRange.success).toBe(false);
  });
});
