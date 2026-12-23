import { createHash } from "node:crypto";

export function computeJdHash(jobDescription: string): string {
  const normalized = jobDescription.trim().toLowerCase().replace(/\s+/g, " ");
  return createHash("sha256").update(normalized).digest("hex").slice(0, 24);
}
