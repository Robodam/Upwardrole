import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileText, Plus, Sparkles } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { ResumeStudioWorkspace } from "@/components/resume-studio/resume-studio-workspace";
import { ResumeLauncher } from "@/components/resume-studio/resume-launcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function ResumeStudioPage({
  searchParams,
}: {
  searchParams: Promise<{ resumeId?: string; applicationId?: string; templateId?: string }>;
}) {
  const params = await searchParams;

  if (params.resumeId) {
    return <ResumeStudioWorkspace resumeId={params.resumeId} />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (params.applicationId) {
    const { data: existingResumes } = await supabase
      .from("resumes")
      .select("id")
      .eq("application_id", params.applicationId)
      .eq("user_id", user.id)
      .order("version_number", { ascending: false })
      .limit(1);

    if (existingResumes?.[0]?.id) {
      redirect(`/resume-studio?resumeId=${existingResumes[0].id}`);
    }

    const { data: app } = await supabase
      .from("applications")
      .select("id, job_title, company_name, target_region")
      .eq("id", params.applicationId)
      .eq("user_id", user.id)
      .single();

    if (app) {
      return (
        <div>
          <WorkspaceHeader
            badge={`Resume Studio · ${app.target_region}`}
            title={`Create a tailored CV for ${app.job_title}`}
            description={app.company_name || "Start from your confirmed Career Profile or let AI tailor wording using approved facts."}
          />
          <ResumeLauncher
            applicationId={app.id}
            initialTemplateId={params.templateId as import("@/types/domain").TemplateId | undefined}
          />
        </div>
      );
    }
  }

  const [resumesRes, appsRes] = await Promise.all([
    supabase
      .from("resumes")
      .select("id, title, version_number, target_region, updated_at, application_id")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(10),
    supabase
      .from("applications")
      .select("id, job_title, company_name, target_region")
      .eq("user_id", user.id)
      .neq("status", "archived")
      .order("last_activity_at", { ascending: false })
      .limit(10),
  ]);

  const resumes = resumesRes.data ?? [];
  const apps = appsRes.data ?? [];

  return (
    <div className="space-y-6">
      <WorkspaceHeader
        badge="Step 3 · Edit, ATS & Export"
        title="Resume Studio"
        description="Edit your tailored CV alongside a live preview, instant ATS estimates, version snapshots, and selectable PDF export."
        primaryAction={{ label: "New application", href: "/applications/new" }}
      />

      {resumes.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-base font-semibold text-ur-ink">Recent versions</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {resumes.map((r) => (
              <Card key={r.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <FileText className="h-4 w-4 text-ur-forest" aria-hidden="true" />
                      {r.title}
                    </CardTitle>
                    <Badge variant="neutral">v{r.version_number} · {r.target_region}</Badge>
                  </div>
                  <CardDescription>
                    Updated {new Date(r.updated_at).toLocaleDateString()}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/resume-studio?resumeId=${r.id}`}>
                      Open editor
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {apps.length > 0 ? (
        <div className="space-y-3">
          <h2 className="font-display text-base font-semibold text-ur-ink">
            Start from an application
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {apps.map((a) => (
              <Card key={a.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base">{a.job_title}</CardTitle>
                    <Badge variant="neutral">{a.target_region}</Badge>
                  </div>
                  <CardDescription>{a.company_name || "Company not specified"}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button size="sm" asChild>
                    <Link href={`/resume-studio?applicationId=${a.id}`}>
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Open in Studio
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <p className="font-display text-base font-semibold text-ur-ink">
              Create an application first
            </p>
            <p className="max-w-md text-sm text-ur-slate">
              Resume Studio ties every CV version to a specific job description and target
              region so your Career Profile stays untouched.
            </p>
            <Button asChild>
              <Link href="/applications/new">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create an application
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
