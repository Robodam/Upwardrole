import type { ExperienceItem } from "@/lib/documents/ast";
import type { TrustCheckIssueType, TrustCheckSeverity } from "@/types/domain";

export interface DeterministicTrustCheckIssue {
  issueType: TrustCheckIssueType;
  severity: TrustCheckSeverity;
  title: string;
  explanation: string;
  flaggedText?: string;
  suggestedCorrection?: string;
}

const VAGUE_PHRASES = [
  "responsible for",
  "helped with",
  "various tasks",
  "good communication skills",
  "results-driven",
  "hard worker",
  "team player",
  "duties included",
  "worked on",
];

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function toMonthIndex(iso?: string): number | null {
  if (!iso) return null;
  const m = iso.match(/^(\d{4})-(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 12 + Number(m[2]);
}

export function runDeterministicTrustCheck(input: {
  summaryText: string;
  experiences: ExperienceItem[];
  unverifiedCertifications: Array<{ name: string; issuer?: string | null }>;
}): DeterministicTrustCheckIssue[] {
  const issues: DeterministicTrustCheckIssue[] = [];

  // 1. Contradictory dates & significant overlaps
  const parsedRanges: Array<{
    label: string;
    start: number;
    end: number;
  }> = [];

  for (const exp of input.experiences) {
    const start = toMonthIndex(exp.startDate);
    const end = exp.isCurrent
      ? new Date().getFullYear() * 12 + (new Date().getMonth() + 1)
      : toMonthIndex(exp.endDate);

    if (start !== null && end !== null && end < start) {
      issues.push({
        issueType: "contradictory_dates",
        severity: "high",
        title: `End date precedes start date (${exp.employer})`,
        explanation: `"${exp.title}" at ${exp.employer} shows an end date (${exp.endDate}) earlier than its start date (${exp.startDate}).`,
        flaggedText: `${exp.startDate} – ${exp.endDate}`,
        suggestedCorrection: "Double-check and correct the employment date range.",
      });
    } else if (start !== null && end !== null) {
      parsedRanges.push({
        label: `${exp.title} at ${exp.employer}`,
        start,
        end,
      });
    }
  }

  for (let i = 0; i < parsedRanges.length; i += 1) {
    for (let j = i + 1; j < parsedRanges.length; j += 1) {
      const a = parsedRanges[i]!;
      const b = parsedRanges[j]!;
      const overlapMonths = Math.min(a.end, b.end) - Math.max(a.start, b.start);
      if (overlapMonths > 3) {
        issues.push({
          issueType: "contradictory_dates",
          severity: "medium",
          title: "Overlapping employment dates",
          explanation: `${a.label} and ${b.label} overlap by roughly ${overlapMonths} months. Confirm whether one was part-time, concurrent, or has an outdated end date.`,
        });
      }
    }
  }

  // 2. Duplicate responsibilities (Jaccard >= 0.78) & repeated opening verbs
  const allBullets: Array<{ text: string; tokens: Set<string>; role: string }> = [];
  const openerCounts = new Map<string, number>();

  for (const exp of input.experiences) {
    for (const raw of exp.bullets ?? []) {
      const bullet = raw.trim();
      if (bullet.length < 12) continue;
      allBullets.push({
        text: bullet,
        tokens: tokenize(bullet),
        role: exp.employer || exp.title,
      });
      const firstWord = bullet.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, "");
      if (firstWord && firstWord.length > 3) {
        openerCounts.set(firstWord, (openerCounts.get(firstWord) ?? 0) + 1);
      }
    }
  }

  for (let i = 0; i < allBullets.length; i += 1) {
    for (let j = i + 1; j < allBullets.length; j += 1) {
      const a = allBullets[i]!;
      const b = allBullets[j]!;
      const sim = jaccardSimilarity(a.tokens, b.tokens);
      if (sim >= 0.78) {
        issues.push({
          issueType: "duplicate_responsibility",
          severity: "medium",
          title: "Duplicate or near-identical bullet",
          explanation: `Very similar wording appears across ${a.role} and ${b.role}. Consider focusing each bullet on a distinct contribution.`,
          flaggedText: b.text.slice(0, 200),
        });
      }
    }
  }

  for (const [verb, count] of openerCounts.entries()) {
    if (count >= 3) {
      issues.push({
        issueType: "repeated_wording",
        severity: "low",
        title: `Repeated opening verb: "${verb}"`,
        explanation: `"${verb}" starts ${count} different bullet points. Varying your action verbs improves readability.`,
      });
    }
  }

  // 3. Vague claims in summary & bullets
  const scanTargets = [
    ...(input.summaryText.trim() ? [input.summaryText.trim()] : []),
    ...allBullets.map((b) => b.text),
  ];

  const flaggedPhrases = new Set<string>();
  for (const target of scanTargets) {
    const lower = target.toLowerCase();
    for (const phrase of VAGUE_PHRASES) {
      if (lower.includes(phrase) && !flaggedPhrases.has(phrase)) {
        flaggedPhrases.add(phrase);
        issues.push({
          issueType: "vague_claim",
          severity: "low",
          title: `Vague phrasing: "${phrase}"`,
          explanation: `"${phrase}" tells employers little about your concrete actions or outcomes. Consider replacing it with specific work you actually performed.`,
          flaggedText: target.slice(0, 220),
        });
      }
    }
  }

  // 4. Unverified credentials / missing issuer
  for (const cert of input.unverifiedCertifications) {
    if (!cert.issuer?.trim()) {
      issues.push({
        issueType: "unverified_credential",
        severity: "medium",
        title: `Missing issuing organisation: ${cert.name}`,
        explanation: `Adding the issuing body and completion date helps employers verify "${cert.name}".`,
        flaggedText: cert.name,
      });
    }
  }

  return issues;
}
