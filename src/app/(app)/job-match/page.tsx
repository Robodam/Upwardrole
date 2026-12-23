import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

export default async function JobMatchPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: apps } = user
    ? await supabase
        .from("applications")
        .select("id, job_title, company_name, target_region, status")
        .eq("user_id", user.id)
        .neq("status", "archived")
        .order("last_activity_at", { ascending: false })
        .limit(10)
    : { data: [] };

  return (
    <div>
      <WorkspaceHeader
        badge="Step 2 · Job Intelligence & Evidence"
        title="Job Match"
        description="Select an application to extract editable requirements and match them strictly to your confirmed Career Profile evidence."
        primaryAction={{ label: "Create an application", href: "/applications/new" }}
      />

      {!apps || apps.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>No active applications yet</CardTitle>
            <CardDescription>
              Paste your first job description to extract requirements and verify your match.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/applications/new">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create an application
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {apps.map((app) => (
            <Card key={app.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{app.job_title}</CardTitle>
                  <Badge variant="neutral">{app.target_region}</Badge>
                </div>
                <CardDescription>
                  {app.company_name || "Company not specified"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/applications/${app.id}/job-match`}>
                    Open Job Match
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
