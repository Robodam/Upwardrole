import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function WorkspaceHeader({
  badge,
  title,
  description,
  primaryAction,
}: {
  badge?: string;
  title: string;
  description: string;
  primaryAction?: { label: string; href: string };
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        {badge && <Badge variant="forest">{badge}</Badge>}
        <h1 className="font-display text-2xl font-bold tracking-tight text-ur-ink sm:text-3xl">
          {title}
        </h1>
        <p className="max-w-2xl text-sm text-ur-slate sm:text-base">{description}</p>
      </div>
      {primaryAction && (
        <Button asChild className="shrink-0">
          <Link href={primaryAction.href}>
            {primaryAction.label}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      )}
    </div>
  );
}

export function MilestonePanel({
  milestone,
  title,
  description,
  bullets,
  nextHref,
  nextLabel,
}: {
  milestone: string;
  title: string;
  description: string;
  bullets: string[];
  nextHref?: string;
  nextLabel?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="mb-1">
          <Badge variant="lime">{milestone}</Badge>
        </div>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ul className="space-y-2 text-sm text-ur-ink">
          {bullets.map((bullet) => (
            <li key={bullet} className="flex items-start gap-2.5">
              <span
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ur-emerald"
              />
              <span>{bullet}</span>
            </li>
          ))}
        </ul>
        {nextHref && nextLabel && (
          <div className="pt-2">
            <Button variant="outline" asChild>
              <Link href={nextHref}>
                {nextLabel}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
