import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { CareerProfileWorkspace } from "@/components/career-profile/career-profile-workspace";
import { ProfileAvatarCard } from "@/components/profile/profile-avatar-card";
import { ProjectImportsCard } from "@/components/career-profile/project-imports-card";
import { DeleteProfileCard } from "@/components/career-profile/delete-profile-card";
import { FeatureFeedbackPrompt } from "@/components/feedback/feature-feedback-prompt";
import { createClient } from "@/lib/supabase/server";

export default async function CareerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ import?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase
        .from("profiles")
        .select("full_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle()
    : { data: null };

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Step 1 · Source of truth"
        title="Career Profile"
        description="Store confirmed roles, achievements, skills, education, certifications, projects, and volunteering once for reuse across every application."
        primaryAction={{ label: "Match a job description", href: "/job-match" }}
      />
      <ProfileAvatarCard
        initialUrl={(profile?.avatar_url as string | null) ?? null}
        displayName={profile?.full_name || user?.email || "Member"}
      />
      <ProjectImportsCard />
      <CareerProfileWorkspace autoOpenImport={params.import === "1"} />
      <FeatureFeedbackPrompt featureArea="career_profile" label="Career Profile" />
      <DeleteProfileCard />
    </div>
  );
}
