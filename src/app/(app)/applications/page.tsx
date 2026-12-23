import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { OpportunityHub } from "@/components/applications/opportunity-hub";

export default function ApplicationsPage() {
  return (
    <div>
      <WorkspaceHeader
        badge="Opportunity Hub"
        title="Your applications"
        description="Keep every job description, target region, CV version, ATS report, and interview session completely independent."
        primaryAction={{ label: "New application", href: "/applications/new" }}
      />
      <OpportunityHub />
    </div>
  );
}
