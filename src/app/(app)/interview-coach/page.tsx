import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { InterviewCoachWorkspace } from "@/components/interview-coach/interview-coach-workspace";
import { createClient } from "@/lib/supabase/server";
import type { RegionCode } from "@/types/domain";

export default async function InterviewCoachPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: apps } = user
    ? await supabase
        .from("applications")
        .select("id, job_title, target_region")
        .eq("user_id", user.id)
        .neq("status", "archived")
        .order("last_activity_at", { ascending: false })
        .limit(20)
    : { data: [] };

  return (
    <div>
      <WorkspaceHeader
        badge="Step 4 · Practice room"
        title="Interview Coach"
        description="Practise one question at a time with job-specific prompts, optional STAR guidance, and constructive saved feedback."
      />
      <InterviewCoachWorkspace
        applications={(apps ?? []).map((a) => ({
          id: a.id,
          job_title: a.job_title,
          target_region: a.target_region as RegionCode,
        }))}
      />
    </div>
  );
}
