import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { JobAlertsManager } from "@/components/alerts/job-alerts-manager";

export default function JobAlertsSettingsPage() {
  return (
    <div>
      <WorkspaceHeader
        badge="Notifications & Alerts"
        title="Job Alerts"
        description="Configure personalised vacancy alerts with instant, daily, or weekly email digests and sponsorship filters."
      />
      <JobAlertsManager />
    </div>
  );
}
