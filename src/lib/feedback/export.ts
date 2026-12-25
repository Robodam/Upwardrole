/**
 * Formula-injection-safe CSV export and structured evidence-based
 * weekly/monthly feedback analysis helpers.
 */

export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  // Mitigate spreadsheet formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export interface FeedbackExportRow {
  id: string;
  feature_area: string;
  rating: number | null;
  comment: string;
  ai_category: string;
  status?: string;
  created_at: string;
  app_version?: string | null;
}

export function buildFeedbackCsv(
  rows: FeedbackExportRow[],
  meta: { periodLabel: string; generatedAt: string }
): string {
  const header = [
    "ID",
    "Feature",
    "Star Rating (1-5)",
    "Category",
    "Status",
    "Written Reason / Suggestion",
    "App Version",
    "Submitted At",
  ];
  const lines = [
    `# UpwardRole Feedback Export · Period: ${meta.periodLabel} · Generated: ${meta.generatedAt}`,
    header.map(escapeCsvCell).join(","),
    ...rows.map((r) =>
      [
        r.id,
        r.feature_area,
        r.rating ?? "",
        r.ai_category,
        r.status ?? "new",
        r.comment,
        r.app_version ?? "2.2.0",
        r.created_at,
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];
  return lines.join("\r\n");
}

export interface FeedbackAnalysisResult {
  sampleSize: number;
  insufficientData: boolean;
  averageRating: number | null;
  medianRating: number | null;
  distribution: Record<number, number>;
  byFeature: Array<{ feature: string; count: number; avgRating: number | null }>;
  themes: Array<{ category: string; count: number; sampleLabel: string }>;
  summary: string;
  recommendations: string[];
}

export function analyzeFeedbackRecords(rows: FeedbackExportRow[]): FeedbackAnalysisResult {
  const ratings = rows
    .map((r) => r.rating)
    .filter((n): n is number => typeof n === "number" && n >= 1 && n <= 5)
    .sort((a, b) => a - b);

  const sampleSize = rows.length;
  const insufficientData = sampleSize < 5;

  const avg =
    ratings.length > 0
      ? Number((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(2))
      : null;

  const median =
    ratings.length === 0
      ? null
      : ratings.length % 2 === 1
        ? ratings[Math.floor(ratings.length / 2)] ?? null
        : Number(
            (
              ((ratings[ratings.length / 2 - 1] ?? 0) +
                (ratings[ratings.length / 2] ?? 0)) /
              2
            ).toFixed(2)
          );

  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const r of ratings) distribution[r] = (distribution[r] ?? 0) + 1;

  const featureMap = new Map<string, number[]>();
  const themeMap = new Map<string, number>();

  for (const row of rows) {
    const arr = featureMap.get(row.feature_area) ?? [];
    if (typeof row.rating === "number") arr.push(row.rating);
    else arr.push(0);
    featureMap.set(row.feature_area, arr);

    themeMap.set(row.ai_category, (themeMap.get(row.ai_category) ?? 0) + 1);
  }

  const byFeature = Array.from(featureMap.entries()).map(([feature, vals]) => {
    const valid = vals.filter((v) => v >= 1 && v <= 5);
    return {
      feature,
      count: vals.length,
      avgRating:
        valid.length > 0
          ? Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(2))
          : null,
    };
  });

  const themes = Array.from(themeMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({
      category,
      count,
      sampleLabel: `${count} submission${count === 1 ? "" : "s"}`,
    }));

  const recommendations: string[] = [];
  if (insufficientData) {
    recommendations.push(
      `Sample size is small (${sampleSize} submission${sampleSize === 1 ? "" : "s"}). Collect more feedback before drawing broad product conclusions.`
    );
  } else {
    const weakest = byFeature
      .filter((f) => f.avgRating !== null)
      .sort((a, b) => (a.avgRating ?? 5) - (b.avgRating ?? 5))[0];
    if (weakest && (weakest.avgRating ?? 5) < 3.5) {
      recommendations.push(
        `Prioritise UX/reliability review for "${weakest.feature}" (avg ${weakest.avgRating}/5 across ${weakest.count} responses).`
      );
    }
    const bugCount = themeMap.get("bug") ?? 0;
    if (bugCount > 0) {
      recommendations.push(`Investigate ${bugCount} bug-tagged feedback item(s) promptly.`);
    }
    const reqCount = themeMap.get("feature_request") ?? 0;
    if (reqCount > 0) {
      recommendations.push(`Triage ${reqCount} feature request(s) for roadmap prioritisation.`);
    }
    if (recommendations.length === 0) {
      recommendations.push("User sentiment is broadly positive — preserve current workflow quality.");
    }
  }

  const summary =
    sampleSize === 0
      ? "No feedback submissions were recorded in this reporting period."
      : `Measured ${sampleSize} submission(s)${avg !== null ? `, average ${avg}/5 (median ${median}/5)` : ""}.${
          insufficientData ? " Note: small sample size — treat trends cautiously." : ""
        }`;

  return {
    sampleSize,
    insufficientData,
    averageRating: avg,
    medianRating: median,
    distribution,
    byFeature,
    themes,
    summary,
    recommendations,
  };
}
