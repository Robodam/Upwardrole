import { describe, expect, it } from "vitest";
import {
  detectUngroundedMetrics,
  enforceEvidenceClassification,
  validateSourceRefs,
} from "@/lib/ai/validator";

describe("AI Provenance & Integrity Validator", () => {
  it("strips source_refs whose entityId is not in the allowed set", () => {
    const allowed = new Set(["11111111-1111-1111-1111-111111111111"]);
    const result = validateSourceRefs(
      [
        { entityType: "experience", entityId: "11111111-1111-1111-1111-111111111111" },
        { entityType: "skill", entityId: "99999999-9999-9999-9999-999999999999" },
      ],
      allowed
    );

    expect(result.validRefs).toHaveLength(1);
    expect(result.strippedCount).toBe(1);
  });

  it("downgrades demonstrated/transferable matches lacking verified evidence", () => {
    expect(enforceEvidenceClassification("demonstrated", 0)).toBe(
      "additional_evidence_needed"
    );
    expect(enforceEvidenceClassification("transferable", 0)).toBe(
      "additional_evidence_needed"
    );
    expect(enforceEvidenceClassification("demonstrated", 1)).toBe("demonstrated");
    expect(enforceEvidenceClassification("no_evidence_found", 0)).toBe(
      "no_evidence_found"
    );
  });

  it("flags ungrounded metrics not present in source texts", () => {
    const flagged = detectUngroundedMetrics(
      "Increased customer retention by 42% and saved £120k while managing 15 tickets daily.",
      ["Managed 15 tickets daily and improved customer retention."]
    );

    expect(flagged).toContain("42%");
    expect(flagged).toContain("£120k");
    expect(flagged).not.toContain("15");
  });
});
