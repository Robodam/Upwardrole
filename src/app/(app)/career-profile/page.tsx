import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { CareerProfileWorkspace } from "@/components/career-profile/career-profile-workspace";

export default async function CareerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ import?: string }>;
}) {
  const params = await searchParams;
  return (
    <div>
      <WorkspaceHeader
        badge="Step 1 · Source of truth"
        title="Career Profile"
        description="Store confirmed roles, achievements, skills, education, certifications, projects, and volunteering once for reuse across every application."
        primaryAction={{ label: "Match a job description", href: "/job-match" }}
      />
      <CareerProfileWorkspace autoOpenImport={params.import === "1"} />
    </div>
  );
}
