"use client";

import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { HERO_VERDICT_FIXTURE } from "@/lib/design-system-fixtures";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

interface HeroVerdictCardProps {
  onOpenAutopsy?: () => void;
}

/** Hero verdict comparison card using .bg-verdict-gradient and 1px hairline borders. */
export function HeroVerdictCard({ onOpenAutopsy }: HeroVerdictCardProps) {
  return (
    <Card className="bg-verdict-gradient">
      <CardHeader className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="verified">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Pre-registered
          </Badge>
          <Badge variant="dashed">Synthetic fixture</Badge>
        </div>

        <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
          {HERO_VERDICT_FIXTURE.studyWindow}
        </p>

        <CardTitle className="font-serif text-2xl leading-[1.12] text-ink md:text-3xl">
          {HERO_VERDICT_FIXTURE.headline}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Two-arm rate comparison */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[calc(var(--radius)*0.65)] border border-trending/30 bg-trending-soft/75 p-3">
            <div className="font-sans text-xs font-medium text-trending">
              Trending Top 40
            </div>
            <div className="tabular-data mt-1 text-2xl font-medium text-ink md:text-3xl">
              {HERO_VERDICT_FIXTURE.trendingCollapseRate}
            </div>
            <div className="tabular-data mt-1 text-xs text-ink-secondary">
              {HERO_VERDICT_FIXTURE.trendingCount}
            </div>
          </div>

          <div className="rounded-[calc(var(--radius)*0.65)] border border-control/30 bg-control-soft/85 p-3">
            <div className="font-sans text-xs font-medium text-control">
              Matched Control
            </div>
            <div className="tabular-data mt-1 text-2xl font-medium text-ink md:text-3xl">
              {HERO_VERDICT_FIXTURE.controlCollapseRate}
            </div>
            <div className="tabular-data mt-1 text-xs text-ink-secondary">
              {HERO_VERDICT_FIXTURE.controlCount}
            </div>
          </div>
        </div>

        {/* Interval summary */}
        <div className="rounded-[calc(var(--radius)*0.65)] border border-hairline bg-surface/90 p-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-sans text-xs font-medium text-ink-secondary">
              Measured gap (&gt;=80% 72h loss)
            </span>
            <span className="tabular-data text-base font-medium text-trending">
              {HERO_VERDICT_FIXTURE.diffPoints}
            </span>
          </div>
          <div className="tabular-data mt-1 text-xs text-ink-secondary">
            {HERO_VERDICT_FIXTURE.ci95}
          </div>
        </div>

        <p className="font-sans text-xs leading-[1.45] text-ink-secondary">
          {HERO_VERDICT_FIXTURE.methodTag}. Placeholder numbers calibrated only for layout &amp; contrast review.
        </p>
      </CardContent>

      <CardFooter className="gap-2">
        {onOpenAutopsy ? (
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between"
            onClick={onOpenAutopsy}
          >
            <span>Inspect sample Pool Autopsy</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <span className="font-mono text-xs text-ink-muted">
            .bg-verdict-gradient · 1px #E2DDD5 · 0 1px 2px elevation
          </span>
        )}
      </CardFooter>
    </Card>
  );
}
