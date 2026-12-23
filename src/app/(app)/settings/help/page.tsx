import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function HelpPage() {
  return (
    <div>
      <WorkspaceHeader
        badge="Help Centre"
        title="How UpwardRole works"
        description="Clear, honest guidance on ATS estimates, TrustCheck, and regional CV conventions."
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Are ATS scores guaranteed?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ur-slate">
            No. UpwardRole separates formatting compatibility, keyword coverage, and requirement
            coverage as estimates to help you improve clarity — never a guarantee of employer
            ATS outcomes.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Will AI invent experience?</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-ur-slate">
            No. Suggestions must trace back to confirmed Career Profile records, and you always
            review and approve changes before they enter a saved document.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
