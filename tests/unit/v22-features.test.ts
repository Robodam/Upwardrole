import { describe, expect, it } from "vitest";
import {
  analyzeFeedbackRecords,
  buildFeedbackCsv,
  escapeCsvCell,
} from "@/lib/feedback/export";

describe("v2.2 feedback exports and evidence-based analysis", () => {
  it("neutralises spreadsheet formula injection characters in CSV exports", () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell("+1+2")).toBe('"\'+1+2"');
    expect(escapeCsvCell("@SUM(A1:A2)")).toBe('"\'@SUM(A1:A2)"');
    expect(escapeCsvCell("Normal note")).toBe('"Normal note"');
  });

  it("builds CSV with reporting period header and safe cells", () => {
    const csv = buildFeedbackCsv(
      [
        {
          id: "fb-1",
          feature_area: "resume_studio",
          rating: 5,
          comment: "=EVIL()",
          ai_category: "positive",
          status: "new",
          created_at: "2026-12-25T10:00:00.000Z",
        },
      ],
      { periodLabel: "Current week", generatedAt: "2026-12-25T12:00:00.000Z" }
    );
    expect(csv).toContain("Current week");
    expect(csv).toContain('"\'=EVIL()"');
  });

  it("flags small sample sizes honestly without fabricating trends", () => {
    const res = analyzeFeedbackRecords([
      {
        id: "1",
        feature_area: "job_match",
        rating: 4,
        comment: "Helpful matching",
        ai_category: "positive",
        created_at: "2026-12-25T10:00:00.000Z",
      },
    ]);
    expect(res.insufficientData).toBe(true);
    expect(res.averageRating).toBe(4);
    expect(res.medianRating).toBe(4);
    expect(res.recommendations[0]).toContain("Sample size is small");
  });

  it("computes average, median, distribution, and prioritised recommendations", () => {
    const res = analyzeFeedbackRecords([
      { id: "1", feature_area: "messages", rating: 2, comment: "Bug when pasting", ai_category: "bug", created_at: "2026-12-25T10:00:00.000Z" },
      { id: "2", feature_area: "messages", rating: 3, comment: "Confusing layout", ai_category: "usability", created_at: "2026-12-25T10:00:00.000Z" },
      { id: "3", feature_area: "messages", rating: 2, comment: "Error sending", ai_category: "bug", created_at: "2026-12-25T10:00:00.000Z" },
      { id: "4", feature_area: "resume_studio", rating: 5, comment: "Love it", ai_category: "positive", created_at: "2026-12-25T10:00:00.000Z" },
      { id: "5", feature_area: "resume_studio", rating: 4, comment: "Wish more fonts", ai_category: "feature_request", created_at: "2026-12-25T10:00:00.000Z" },
    ]);
    expect(res.insufficientData).toBe(false);
    expect(res.averageRating).toBe(3.2);
    expect(res.medianRating).toBe(3);
    expect(res.distribution[2]).toBe(2);
    expect(res.recommendations.some((r) => r.includes("messages"))).toBe(true);
    expect(res.recommendations.some((r) => r.includes("bug"))).toBe(true);
  });
});
