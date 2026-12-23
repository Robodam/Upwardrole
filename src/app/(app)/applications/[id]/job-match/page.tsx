import { JobMatchWorkspace } from "@/components/job-match/job-match-workspace";

export default async function ApplicationJobMatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <JobMatchWorkspace applicationId={id} />;
}
