import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { TemplatesGallery } from "@/components/templates/templates-gallery";
import { createClient } from "@/lib/supabase/server";
import type { RegionCode, TemplateId } from "@/types/domain";

export default async function TemplatesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let defaultRegion: RegionCode = "GB";
  let resumes: Array<{
    id: string;
    title: string;
    version_number: number;
    template_id: TemplateId;
    is_locked: boolean;
    revision: number;
  }> = [];
  let applications: Array<{
    id: string;
    job_title: string;
    target_region: RegionCode;
  }> = [];

  if (user) {
    const [profileRes, resumesRes, appsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("default_target_region")
        .eq("id", user.id)
        .single(),
      supabase
        .from("resumes")
        .select("id, title, version_number, template_id, is_locked, revision")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(15),
      supabase
        .from("applications")
        .select("id, job_title, target_region")
        .eq("user_id", user.id)
        .neq("status", "archived")
        .order("last_activity_at", { ascending: false })
        .limit(10),
    ]);

    if (profileRes.data?.default_target_region) {
      defaultRegion = profileRes.data.default_target_region as RegionCode;
    }
    resumes = (resumesRes.data ?? []) as typeof resumes;
    applications = (appsRes.data ?? []) as typeof applications;
  }

  return (
    <div>
      <WorkspaceHeader
        badge="Template registry · Live AST"
        title="ATS-conscious document templates"
        description="Preview every layout with real formatting and apply any template to your CV — all 5 render faithfully in HTML, selectable PDF, and semantic DOCX."
        primaryAction={{ label: "Open Resume Studio", href: "/resume-studio" }}
      />
      <TemplatesGallery
        defaultRegion={defaultRegion}
        resumes={resumes}
        applications={applications}
      />
    </div>
  );
}
