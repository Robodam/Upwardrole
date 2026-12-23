import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { NewApplicationForm } from "@/components/applications/new-application-form";
import { createClient } from "@/lib/supabase/server";
import type { RegionCode } from "@/types/domain";

export default async function NewApplicationPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let defaultRegion: RegionCode = "GB";
  if (user) {
    const { data } = await supabase
      .from("profiles")
      .select("default_target_region")
      .eq("id", user.id)
      .single();
    if (data?.default_target_region) {
      defaultRegion = data.default_target_region as RegionCode;
    }
  }

  return (
    <div>
      <WorkspaceHeader
        badge="New application"
        title="Create an independent application"
        description="Choose the target country for this vacancy without changing your default Career Profile settings."
      />
      <NewApplicationForm defaultRegion={defaultRegion} />
    </div>
  );
}
