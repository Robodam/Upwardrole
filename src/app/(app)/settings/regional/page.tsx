import { WorkspaceHeader } from "@/components/layout/placeholder-workspace";
import { REGION_LIST } from "@/lib/regional/regions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RegionalSettingsPage() {
  return (
    <div>
      <WorkspaceHeader
        badge="Regional Resume Engine"
        title="Regional preferences"
        description="Conventions are configurable guidance, never rigid rules. Each application can override its target country independently."
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {REGION_LIST.map((region) => (
          <Card key={region.code}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{region.name}</CardTitle>
                <Badge variant="neutral">{region.code}</Badge>
              </div>
              <CardDescription>
                {region.docTerm} · {region.paperSize} · {region.dateFormat}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-ur-slate">
              <p>{region.includePhotoGuidance}</p>
              {region.languageNote && (
                <p className="text-ur-ink">{region.languageNote}</p>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Badge variant="forest">{region.spellingLocale}</Badge>
                <Badge variant="neutral">
                  {region.recommendedPages.entry}–{region.recommendedPages.experienced} pages
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
