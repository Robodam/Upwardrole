import { z } from "zod";
import { requireUser } from "@/lib/auth/require-user";
import { AppError, jsonError, jsonSuccess } from "@/lib/errors";
import { runStructuredWorkflow } from "@/lib/ai/client";
import { evidenceMatchOutputSchema } from "@/lib/ai/schemas";
import {
  enforceEvidenceClassification,
  validateSourceRefs,
} from "@/lib/ai/validator";
import type { SourceRef } from "@/types/domain";

export const maxDuration = 60;

const uuidSchema = z.string().uuid();

const EVIDENCE_MATCHER_PROMPT = `You are UpwardRole's Evidence Matcher.
Compare each job requirement strictly against the candidate's CONFIRMED Career Profile evidence items.

CRITICAL ANTI-FABRICATION RULES:
1. Classify each requirement as EXACTLY one of:
   - "demonstrated": Direct, clear supporting evidence exists in the confirmed items.
   - "transferable": Related/adjacent skill or experience exists (e.g., hospitality leadership for IT team coordination).
   - "additional_evidence_needed": Some hint exists, or it is plausible, but specific proof/context is missing. Ask a concise followUpQuestion.
   - "no_evidence_found": Nothing in the confirmed profile supports this requirement. Do NOT invent experience.
2. Whenever you classify as "demonstrated" or "transferable", you MUST cite at least one exact sourceRef using the verbatim entityType and entityId UUID provided in the evidence list.
3. Never cite IDs that are not present in the provided list.
4. Keep rationale concise, honest, and grounded in the actual snippet.

Return ONLY valid JSON:
{
  "matches": [
    {
      "requirementId": "<uuid>",
      "classification": "demonstrated" | "transferable" | "additional_evidence_needed" | "no_evidence_found",
      "rationale": "Clear explanation referencing supporting evidence or gap",
      "sourceRefs": [{ "entityType": "...", "entityId": "<exact uuid>", "snippet": "short quote" }],
      "followUpQuestion": "Optional question when evidence is incomplete"
    }
  ]
}`;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      throw new AppError("VALIDATION_ERROR", "Invalid application ID.", 400);
    }

    const { supabase, user } = await requireUser();

    const [
      reqRes,
      expRes,
      achRes,
      skillRes,
      eduRes,
      certRes,
      projRes,
      volRes,
    ] = await Promise.all([
      supabase
        .from("job_requirements")
        .select("id, title, description, priority, category, keywords")
        .eq("application_id", id)
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("experiences")
        .select("id, job_title, employer, responsibilities")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
      supabase
        .from("achievements")
        .select("id, statement, metric_value")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
      supabase
        .from("skills")
        .select("id, name, category, evidence_summary")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
      supabase
        .from("education")
        .select("id, qualification, institution, field_of_study")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
      supabase
        .from("certifications")
        .select("id, name, issuer")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
      supabase
        .from("projects")
        .select("id, name, role, summary, technologies")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
      supabase
        .from("volunteering")
        .select("id, role, organisation, highlights")
        .eq("user_id", user.id)
        .eq("review_status", "confirmed"),
    ]);

    const requirements = reqRes.data ?? [];
    if (requirements.length === 0) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Analyse the job description or add at least one requirement before matching evidence.",
        400
      );
    }

    const evidenceItems: Array<{
      entityType: SourceRef["entityType"];
      entityId: string;
      text: string;
    }> = [];

    for (const e of expRes.data ?? []) {
      evidenceItems.push({
        entityType: "experience",
        entityId: e.id,
        text: `${e.job_title} at ${e.employer}: ${(e.responsibilities ?? []).join("; ")}`,
      });
    }
    for (const a of achRes.data ?? []) {
      evidenceItems.push({
        entityType: "achievement",
        entityId: a.id,
        text: `${a.statement}${a.metric_value ? ` (${a.metric_value})` : ""}`,
      });
    }
    for (const s of skillRes.data ?? []) {
      evidenceItems.push({
        entityType: "skill",
        entityId: s.id,
        text: `${s.name} [${s.category}]${s.evidence_summary ? `: ${s.evidence_summary}` : ""}`,
      });
    }
    for (const ed of eduRes.data ?? []) {
      evidenceItems.push({
        entityType: "education",
        entityId: ed.id,
        text: `${ed.qualification}${ed.field_of_study ? ` in ${ed.field_of_study}` : ""} — ${ed.institution}`,
      });
    }
    for (const c of certRes.data ?? []) {
      evidenceItems.push({
        entityType: "certification",
        entityId: c.id,
        text: `${c.name}${c.issuer ? ` (${c.issuer})` : ""}`,
      });
    }
    for (const p of projRes.data ?? []) {
      evidenceItems.push({
        entityType: "project",
        entityId: p.id,
        text: `${p.name}${p.role ? ` (${p.role})` : ""}: ${p.summary ?? ""} ${(p.technologies ?? []).join(", ")}`,
      });
    }
    for (const v of volRes.data ?? []) {
      evidenceItems.push({
        entityType: "volunteering",
        entityId: v.id,
        text: `${v.role} at ${v.organisation}: ${(v.highlights ?? []).join("; ")}`,
      });
    }

    const allowedEntityIds = new Set(evidenceItems.map((i) => i.entityId));
    const allowedReqIds = new Set(requirements.map((r) => r.id));

    const userPrompt = `JOB REQUIREMENTS:\n${JSON.stringify(requirements, null, 2)}\n\nCONFIRMED CANDIDATE EVIDENCE:\n${JSON.stringify(evidenceItems, null, 2)}`;

    const aiResult = await runStructuredWorkflow({
      userId: user.id,
      workflow: "evidence_matcher",
      tier: "quality",
      systemPrompt: EVIDENCE_MATCHER_PROMPT,
      userPrompt,
      schema: evidenceMatchOutputSchema,
      timeoutMs: 45_000,
    });

    // Server-side provenance & anti-hallucination enforcement
    let strippedTotal = 0;
    const rowsToUpsert = aiResult.matches
      .filter((m) => allowedReqIds.has(m.requirementId))
      .map((m) => {
        const { validRefs, strippedCount } = validateSourceRefs(
          m.sourceRefs,
          allowedEntityIds
        );
        strippedTotal += strippedCount;
        const safeClassification = enforceEvidenceClassification(
          m.classification,
          validRefs.length
        );

        return {
          user_id: user.id,
          application_id: id,
          requirement_id: m.requirementId,
          classification: safeClassification,
          rationale: m.rationale,
          source_refs: validRefs,
          follow_up_question: m.followUpQuestion ?? null,
          review_status: "pending_review",
        };
      });

    if (rowsToUpsert.length > 0) {
      const { error } = await supabase
        .from("evidence_matches")
        .upsert(rowsToUpsert, { onConflict: "requirement_id" });

      if (error) {
        throw new AppError("INTERNAL_ERROR", error.message, 500, { retryable: true });
      }
    }

    const { data: savedMatches } = await supabase
      .from("evidence_matches")
      .select("*")
      .eq("application_id", id)
      .eq("user_id", user.id);

    await supabase
      .from("applications")
      .update({ last_activity_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id);

    return jsonSuccess({
      matches: savedMatches ?? [],
      confirmedEvidenceCount: evidenceItems.length,
      strippedInvalidRefs: strippedTotal,
    });
  } catch (err) {
    return jsonError(err);
  }
}
