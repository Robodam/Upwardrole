import { describe, expect, it } from "vitest";
import { runDeterministicTrustCheck } from "@/lib/trustcheck";

describe("Deterministic TrustCheck Analyzer", () => {
  it("flags contradictory dates where end precedes start", () => {
    const issues = runDeterministicTrustCheck({
      summaryText: "Experienced analyst delivering weekly insights.",
      experiences: [
        {
          title: "Analyst",
          employer: "Acme",
          startDate: "2024-05-01",
          endDate: "2023-01-01",
          bullets: ["Prepared dashboards for operations teams."],
        },
      ],
      unverifiedCertifications: [],
    });

    expect(issues.some((i) => i.issueType === "contradictory_dates" && i.severity === "high")).toBe(
      true
    );
  });

  it("flags duplicate bullets, repeated opening verbs, and vague claims", () => {
    const issues = runDeterministicTrustCheck({
      summaryText: "Results-driven hard worker seeking a new role.",
      experiences: [
        {
          title: "Agent",
          employer: "One",
          bullets: [
            "Managed customer support queues and resolved escalated tickets daily.",
            "Managed customer support queues and resolved escalated tickets promptly.",
            "Managed weekly shift schedules across retail staff.",
          ],
        },
      ],
      unverifiedCertifications: [{ name: "ITIL Foundation", issuer: "" }],
    });

    const types = new Set(issues.map((i) => i.issueType));
    expect(types.has("duplicate_responsibility")).toBe(true);
    expect(types.has("repeated_wording")).toBe(true);
    expect(types.has("vague_claim")).toBe(true);
    expect(types.has("unverified_credential")).toBe(true);
  });
});
