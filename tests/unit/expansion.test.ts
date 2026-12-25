import { describe, expect, it } from "vitest";
import { parseContactFile } from "@/lib/interviews/contact-parser";
import { DEFAULT_ENTITLEMENTS } from "@/lib/entitlements/definitions";

describe("Platform expansion helpers & business rules", () => {
  it("parses CSV and vCard partner contacts with deduplication", () => {
    const csv = `name,email\nSarah Khan,sarah@example.com\nDuplicate,sarah@example.com\nBen Lee,ben@example.com`;
    const fromCsv = parseContactFile("partners.csv", csv);
    expect(fromCsv).toHaveLength(2);
    expect(fromCsv[0]).toEqual({ name: "Sarah Khan", email: "sarah@example.com" });

    const vcf = `BEGIN:VCARD\nVERSION:3.0\nFN:Grace Okafor\nEMAIL:grace@example.com\nEND:VCARD`;
    const fromVcf = parseContactFile("contacts.vcf", vcf);
    expect(fromVcf).toEqual([{ name: "Grace Okafor", email: "grace@example.com" }]);
  });

  it("enforces expanded Free/Pro/Premium interview, viewer, and ad limits", () => {
    expect(DEFAULT_ENTITLEMENTS.free.interview_max_duration_min.limit).toBe(10);
    expect(DEFAULT_ENTITLEMENTS.pro.interview_max_duration_min.limit).toBe(60);
    expect(DEFAULT_ENTITLEMENTS.premium.interview_max_duration_min.limit).toBe(120);

    expect(DEFAULT_ENTITLEMENTS.free.interview_monthly_minutes.limit).toBe(30);
    expect(DEFAULT_ENTITLEMENTS.free.group_interview_max_participants.limit).toBe(2);

    expect(DEFAULT_ENTITLEMENTS.free.profile_viewers_limit.limit).toBe(4);
    expect(DEFAULT_ENTITLEMENTS.pro.profile_viewers_limit.limit).toBe(25);
    expect(DEFAULT_ENTITLEMENTS.premium.profile_viewers_limit.limit).toBeNull();

    expect(DEFAULT_ENTITLEMENTS.free.sponsored_ads_limit.limit).toBe(2);
    expect(DEFAULT_ENTITLEMENTS.pro.sponsored_ads_limit.limit).toBe(10);
    expect(DEFAULT_ENTITLEMENTS.premium.sponsored_ads_limit.limit).toBe(50);
  });
});
