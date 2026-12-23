import { describe, expect, it } from "vitest";
import { calculateCompletenessScore } from "@/lib/career-profile/completeness";
import { detectValidatedFileType } from "@/lib/documents/file-type";

describe("Career Profile completeness", () => {
  it("scores an empty profile as 0", () => {
    expect(
      calculateCompletenessScore({
        headline: "",
        professionalSummary: "",
        experiencesCount: 0,
        achievementsCount: 0,
        skillsCount: 0,
        educationCount: 0,
        certificationsCount: 0,
        projectsCount: 0,
        volunteeringCount: 0,
      })
    ).toBe(0);
  });

  it("rewards a well-populated profile up to 100", () => {
    expect(
      calculateCompletenessScore({
        headline: "Customer Operations Lead",
        professionalSummary:
          "Experienced operations lead with a track record of coaching support teams and improving response times.",
        contactEmail: "sarah@example.com",
        locationDisplay: "Manchester, UK",
        experiencesCount: 2,
        achievementsCount: 3,
        skillsCount: 6,
        educationCount: 1,
        certificationsCount: 1,
        projectsCount: 1,
        volunteeringCount: 0,
      })
    ).toBe(100);
  });
});

describe("File signature validation", () => {
  it("accepts valid PDF magic bytes", () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    expect(detectValidatedFileType(pdfBytes).ext).toBe("pdf");
  });

  it("accepts valid DOCX/ZIP magic bytes", () => {
    const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    expect(detectValidatedFileType(zipBytes).ext).toBe("docx");
  });

  it("rejects arbitrary executable or plain text headers", () => {
    const badBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03]);
    expect(() => detectValidatedFileType(badBytes)).toThrow();
  });
});
