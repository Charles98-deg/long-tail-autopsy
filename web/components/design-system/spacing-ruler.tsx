"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

interface SpacingMeasurement {
  viewportWidth: number;
  breakpoint: string;
  pageGutter: string;
  sectionGap: string;
  cardPad: string;
}

/** Live viewport breakpoint and CSS custom-property spacing ruler. */
export function SpacingRuler() {
  const [measurement, setMeasurement] = useState<SpacingMeasurement>({
    viewportWidth: 0,
    breakpoint: "measuring…",
    pageGutter: "1rem (16px)",
    sectionGap: "2rem (32px)",
    cardPad: "1rem (16px)",
  });

  useEffect(() => {
    const read = () => {
      const width = window.innerWidth;
      const styles = window.getComputedStyle(document.documentElement);
      const breakpoint =
        width < 768
          ? "< 768px · Mobile (Single Column)"
          : width < 1024
            ? "768px–1023px · Tablet (Desktop Spacing)"
            : width <= 1280
              ? "1024px–1280px · Desktop (12-Col Editorial)"
              : "> 1280px · Wide (Max-w-7xl Capped)";

      setMeasurement({
        viewportWidth: width,
        breakpoint,
        pageGutter: styles.getPropertyValue("--page-gutter").trim() || "1rem",
        sectionGap: styles.getPropertyValue("--section-gap").trim() || "2rem",
        cardPad: styles.getPropertyValue("--card-pad").trim() || "1rem",
      });
    };

    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  const tokens = [
    {
      name: "--page-gutter",
      mobile: "1rem (16px)",
      desktop: "2rem (32px)",
      live: measurement.pageGutter,
      cssVar: "var(--page-gutter)",
      purpose: "Horizontal outer page padding",
    },
    {
      name: "--section-gap",
      mobile: "2rem (32px)",
      desktop: "3.5rem (56px)",
      live: measurement.sectionGap,
      cssVar: "var(--section-gap)",
      purpose: "Vertical rhythm between major editorial blocks",
    },
    {
      name: "--card-pad",
      mobile: "1rem (16px)",
      desktop: "1.5rem (24px)",
      live: measurement.cardPad,
      cssVar: "var(--card-pad)",
      purpose: "Inner padding of verdict cards, plot frames & panels",
    },
  ];

  return (
    <section
      id="spacing"
      aria-labelledby="spacing-heading"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            03 · Spacing &amp; Breakpoint Ruler
          </p>
          <h2
            id="spacing-heading"
            className="font-serif text-2xl leading-[1.15] tracking-[-0.01em] text-ink md:text-3xl"
          >
            Adaptive Gutters, Gaps &amp; Tap Targets
          </h2>
        </div>
        <Badge variant="control">
          <span className="tabular-data">
            {measurement.viewportWidth > 0 ? `${measurement.viewportWidth}px` : "SSR"} ·{" "}
            {measurement.breakpoint}
          </span>
        </Badge>
      </div>

      <Card>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            {tokens.map((token) => (
              <div
                key={token.name}
                className="space-y-2 border-b border-hairline pb-4 last:border-b-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="font-mono text-sm font-medium text-ink">
                      {token.name}
                    </code>
                    <span className="font-sans text-xs text-ink-secondary">
                      {token.purpose}
                    </span>
                  </div>
                  <div className="tabular-data flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                    <span>&lt;768px: {token.mobile}</span>
                    <span>&gt;=768px: {token.desktop}</span>
                    <Badge variant="verified">Active: {token.live}</Badge>
                  </div>
                </div>

                {/* Live CSS-variable-driven visual bar */}
                <div className="flex items-center gap-3 rounded bg-subtle p-2">
                  <div
                    aria-hidden="true"
                    className="h-5 shrink-0 rounded-[2px] border border-control bg-control/20"
                    style={{ width: token.cssVar }}
                  />
                  <span className="tabular-data text-xs text-ink-secondary">
                    Rendered width = {token.cssVar}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Nested box-model & 44px touch-target proof */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-[calc(var(--radius)*0.65)] border border-dashed border-ink-muted bg-subtle/60 p-[var(--page-gutter)]">
              <div className="mb-2 font-mono text-xs text-ink-secondary">
                Outer padding: --page-gutter ({measurement.pageGutter})
              </div>
              <div className="rounded-[calc(var(--radius)*0.5)] border border-hairline bg-surface p-[var(--card-pad)]">
                <div className="font-mono text-xs text-ink">
                  Inner padding: --card-pad ({measurement.cardPad})
                </div>
                <p className="mt-1 font-sans text-xs text-ink-secondary">
                  Both outer gutter and inner card pad scale automatically at{" "}
                  <code className="font-mono">@media (min-width: 768px)</code>.
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 rounded-[calc(var(--radius)*0.65)] border border-hairline bg-surface p-4">
              <div>
                <div className="font-mono text-xs text-ink-muted">
                  TOUCH TARGET FLOOR (44 × 44 PX)
                </div>
                <p className="mt-1 font-sans text-xs text-ink-secondary">
                  Every mobile action enforces <code className="font-mono">min-h-11 min-w-11</code> with at least <code className="font-mono">8px</code> (<code className="font-mono">gap-2</code>) between neighbors.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="tabular-data flex h-11 w-11 shrink-0 items-center justify-center rounded border border-trending bg-trending-soft text-xs font-medium text-trending">
                  44×44
                </div>
                <div className="tabular-data flex h-11 flex-1 items-center justify-center rounded border border-control bg-control-soft px-3 text-xs font-medium text-control">
                  min-h-11 full-thumb control
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
