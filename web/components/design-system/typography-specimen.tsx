"use client";

import { useEffect, useRef, useState } from "react";
import { TABULAR_ALIGNMENT_FIXTURE } from "@/lib/design-system-fixtures";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PoolAddress } from "@/components/ui/pool-address";

interface ScaleSpec {
  id: string;
  label: string;
  classes: string;
  sample: string;
  familyLabel: string;
}

const TYPE_SPECS: ScaleSpec[] = [
  {
    id: "display",
    label: "Page / Finding Headline",
    classes: "font-serif text-3xl leading-[1.1] tracking-[-0.015em] text-ink md:text-5xl md:leading-[1.06]",
    sample: "Do trending Solana pools lose liquidity faster than matched peers?",
    familyLabel: "Instrument Serif · 400",
  },
  {
    id: "section",
    label: "Section Heading",
    classes: "font-serif text-2xl leading-[1.15] tracking-[-0.01em] text-ink md:text-3xl",
    sample: "72-Hour Liquidity Survival Curve (Synthetic Specimen)",
    familyLabel: "Instrument Serif · 400",
  },
  {
    id: "italic",
    label: "Editorial Italic Emphasis",
    classes: "font-serif italic text-xl leading-[1.2] text-ink md:text-2xl",
    sample: "Facts measured on a pre-registered 72-hour clock, never advice.",
    familyLabel: "Instrument Serif · Italic",
  },
  {
    id: "body",
    label: "Editorial Body & Finding Prose (65ch measure)",
    classes: "max-w-[65ch] font-sans text-[15px] leading-[1.55] text-ink md:text-base",
    sample:
      "Every pool entering the 24h Top 40 cohort is paired with a matched non-trending pool of comparable age and entry liquidity, then checked at t0+1h, +6h, +24h, +48h, and +72h.",
    familyLabel: "Inter · Sans",
  },
  {
    id: "secondary",
    label: "Secondary Prose & Table Caption",
    classes: "max-w-[65ch] font-sans text-sm leading-[1.45] text-ink-secondary",
    sample:
      "Minimum font size is 12px (text-xs) across archival stamps, badges, and footer attribution so numbers remain legible on low-cost mobile LCDs.",
    familyLabel: "Inter · 14px",
  },
];

function MeasuredSpecimen({ spec }: { spec: ScaleSpec }) {
  const sampleRef = useRef<HTMLParagraphElement>(null);
  const [metrics, setMetrics] = useState<string>("—");

  useEffect(() => {
    const update = () => {
      if (!sampleRef.current) return;
      const computed = window.getComputedStyle(sampleRef.current);
      setMetrics(`${computed.fontSize} / ${computed.lineHeight}`);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <div className="space-y-2 border-b border-hairline pb-5 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-sans text-xs font-medium text-ink">
            {spec.label}
          </span>
          <Badge variant="neutral">{spec.familyLabel}</Badge>
        </div>
        <span className="tabular-data text-xs text-ink-secondary">
          Computed: {metrics}
        </span>
      </div>
      <p ref={sampleRef} className={spec.classes}>
        {spec.sample}
      </p>
      <code className="block rounded bg-subtle px-2.5 py-1.5 font-mono text-xs text-ink-secondary">
        {spec.classes}
      </code>
    </div>
  );
}

/** Live typography hierarchy and JetBrains Mono tabular alignment specimen. */
export function TypographySpecimen() {
  return (
    <section
      id="typography"
      aria-labelledby="typography-heading"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            02 · Responsive Typography Scale
          </p>
          <h2
            id="typography-heading"
            className="font-serif text-2xl leading-[1.15] tracking-[-0.01em] text-ink md:text-3xl"
          >
            Instrument Serif, Inter &amp; Tabular Mono
          </h2>
        </div>
        <span className="font-mono text-xs text-ink-secondary">
          Resize viewport to verify 3xl → 5xl step
        </span>
      </div>

      <Card>
        <CardContent className="space-y-5">
          {TYPE_SPECS.map((spec) => (
            <MeasuredSpecimen key={spec.id} spec={spec} />
          ))}
        </CardContent>
      </Card>

      {/* JetBrains Mono .tabular-data aligned columns */}
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-serif text-xl leading-[1.2] text-ink">
                Tabular Number Alignment (<code className="font-mono text-sm">.tabular-data</code>)
              </h3>
              <p className="font-sans text-sm text-ink-secondary">
                Multi-magnitude dollar liquidity, token share <code className="font-mono text-xs">w</code>, and percentage deltas lock column decimal &amp; digit widths.
              </p>
            </div>
            <Badge variant="neutral">Synthetic specimen</Badge>
          </div>

          <div className="overflow-x-auto rounded-[calc(var(--radius)*0.65)] border border-hairline">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <thead>
                <tr className="border-b border-hairline bg-subtle text-xs font-medium text-ink-secondary">
                  <th className="px-3 py-2.5">Pool (DEX)</th>
                  <th className="px-3 py-2.5 text-right">Entry L(t0)</th>
                  <th className="px-3 py-2.5 text-right">72h L(end)</th>
                  <th className="px-3 py-2.5 text-right">Share w</th>
                  <th className="px-3 py-2.5 text-right">Change</th>
                  <th className="px-3 py-2.5">Status Label</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline bg-surface text-sm">
                {TABULAR_ALIGNMENT_FIXTURE.map((row) => (
                  <tr key={row.pair}>
                    <td className="px-3 py-2.5">
                      <div className="font-sans font-medium text-ink">{row.pair}</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="font-sans text-xs text-ink-muted">{row.dex}</span>
                        <PoolAddress address={row.poolAddress} />
                      </div>
                    </td>
                    <td className="tabular-data px-3 py-2.5 text-right text-ink">
                      {row.entry}
                    </td>
                    <td className="tabular-data px-3 py-2.5 text-right text-ink">
                      {row.latest}
                    </td>
                    <td className="tabular-data px-3 py-2.5 text-right text-ink-secondary">
                      {row.w}
                    </td>
                    <td className="tabular-data px-3 py-2.5 text-right font-medium text-ink">
                      {row.delta}
                    </td>
                    <td className="px-3 py-2.5">
                      <Badge
                        variant={
                          row.status === "Token liquidity collapsed"
                            ? "trending"
                            : row.status === "No 80% drop seen"
                              ? "verified"
                              : row.status === "Pool drop only"
                                ? "control"
                                : "dashed"
                        }
                      >
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
