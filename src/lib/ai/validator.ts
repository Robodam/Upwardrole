import type { MatchClassification, SourceRef } from "@/types/domain";

/**
 * Filters AI-returned source_refs down to entity IDs that actually exist in the
 * authenticated user's confirmed Career Profile snapshot.
 */
export function validateSourceRefs(
  refs: SourceRef[],
  allowedEntityIds: Set<string>
): { validRefs: SourceRef[]; strippedCount: number } {
  const validRefs: SourceRef[] = [];
  let strippedCount = 0;

  for (const ref of refs) {
    if (allowedEntityIds.has(ref.entityId)) {
      validRefs.push(ref);
    } else {
      strippedCount += 1;
    }
  }

  return { validRefs, strippedCount };
}

/**
 * Downgrades match classification if the AI claimed demonstrated experience
 * without any verifiable source reference from the user's profile.
 */
export function enforceEvidenceClassification(
  classification: MatchClassification,
  validRefCount: number
): MatchClassification {
  if (
    (classification === "demonstrated" || classification === "transferable") &&
    validRefCount === 0
  ) {
    return "additional_evidence_needed";
  }
  return classification;
}

const NUMERIC_TOKEN_REGEX = /(?:£|\$|€)?\d+(?:[.,]\d+)*(?:%|\+|k|m|b)?/gi;

/**
 * Detects numbers/metrics introduced in generated text that do not appear in
 * any referenced source text. Returns flagged tokens so UI can warn before saving.
 */
export function detectUngroundedMetrics(
  generatedText: string,
  sourceTexts: string[]
): string[] {
  const corpus = sourceTexts.join(" ").toLowerCase();
  const matches = generatedText.match(NUMERIC_TOKEN_REGEX) ?? [];
  const ungrounded = new Set<string>();

  for (const raw of matches) {
    const token = raw.toLowerCase();
    // Ignore isolated single-digit structural numbers like "1" unless currency/%
    if (/^\d$/.test(token)) continue;
    if (!corpus.includes(token)) {
      ungrounded.add(raw);
    }
  }

  return Array.from(ungrounded);
}
