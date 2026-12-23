export interface CompletenessSnapshot {
  headline: string;
  professionalSummary: string;
  contactEmail?: string | null;
  locationDisplay?: string | null;
  experiencesCount: number;
  achievementsCount: number;
  skillsCount: number;
  educationCount: number;
  certificationsCount: number;
  projectsCount: number;
  volunteeringCount: number;
}

/**
 * Computes a deterministic 0-100 Career Profile completeness score.
 * Designed so graduates and career changers can reach high completeness
 * via projects/volunteering even with fewer formal roles.
 */
export function calculateCompletenessScore(snapshot: CompletenessSnapshot): number {
  let score = 0;

  if (snapshot.headline.trim().length >= 3) score += 8;
  if (snapshot.professionalSummary.trim().length >= 40) score += 14;
  if (snapshot.contactEmail?.trim()) score += 5;
  if (snapshot.locationDisplay?.trim()) score += 3;

  if (snapshot.experiencesCount >= 1) score += 18;
  if (snapshot.experiencesCount >= 2) score += 8;

  if (snapshot.achievementsCount >= 1) score += 10;
  if (snapshot.achievementsCount >= 3) score += 4;

  if (snapshot.skillsCount >= 3) score += 10;
  if (snapshot.skillsCount >= 6) score += 4;

  if (snapshot.educationCount >= 1) score += 10;

  const extras =
    snapshot.certificationsCount +
    snapshot.projectsCount +
    snapshot.volunteeringCount;
  if (extras >= 1) score += 6;

  return Math.min(100, score);
}
