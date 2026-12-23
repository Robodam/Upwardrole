import { describe, expect, it } from "vitest";
import { findCatalogItem, formatMoneyMinor } from "@/lib/billing/catalog";
import { computeDeterministicJobMatch } from "@/lib/marketplace/schemas";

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
