"use client";

import { useState } from "react";
import Link from "next/link";
import { SYNTHETIC_FIXTURE_NOTICE } from "@/lib/design-system-fixtures";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HeroVerdictCard } from "@/components/design-system/hero-verdict-card";
import { PoolAutopsyDrawer } from "@/components/design-system/pool-autopsy-drawer";
import { SpacingRuler } from "@/components/design-system/spacing-ruler";
import { SurvivalCurvePlot } from "@/components/design-system/survival-curve-plot";
import { TokenSwatches } from "@/components/design-system/token-swatches";
import { TypographySpecimen } from "@/components/design-system/typography-specimen";

const SECTION_LINKS = [
  { href: "#tokens", label: "01 Tokens" },
  { href: "#typography", label: "02 Type" },
  { href: "#spacing", label: "03 Spacing" },
  { href: "#chart", label: "04 Curve" },
  { href: "#drawer-prototype", label: "05 Drawer" },
];

/** Interactive client shell implementing the 12-col editorial layout for /design-system. */
export function DesignSystemShowcase() {
  const [autopsyOpen, setAutopsyOpen] = useState(false);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top archival masthead */}
      <header className="border-b border-hairline bg-editorial-wash pt-5 pb-4 md:pt-8 md:pb-6">
        <div className="mx-auto w-full max-w-7xl px-[var(--page-gutter)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
              TRENDING AUTOPSY · DESIGN SYSTEM SPECIMEN
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="dashed">Synthetic fixture</Badge>
              <Link
                href="/"
                className="inline-flex min-h-11 items-center rounded-[calc(var(--radius)*0.5)] border border-hairline bg-surface px-3 font-sans text-xs font-medium text-ink hover:bg-subtle focus-visible:outline-2 focus-visible:outline-control"
              >
                Home
              </Link>
            </div>
          </div>

          <h1 className="font-serif text-3xl leading-[1.1] tracking-[-0.015em] text-ink md:text-5xl md:leading-[1.06]">
            Archival Newsprint &amp; Ledger System
          </h1>

          <p className="max-w-[65ch] font-sans text-[15px] leading-[1.55] text-ink-secondary md:text-base">
            {SYNTHETIC_FIXTURE_NOTICE}
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-[var(--page-gutter)]">
        {/* Sticky compact mobile section bar (<1024px) */}
        <nav
          aria-label="Design system sections"
          className="sticky top-0 z-30 -mx-[var(--page-gutter)] flex items-center gap-2 overflow-x-auto border-b border-hairline bg-canvas/95 px-[var(--page-gutter)] py-2 backdrop-blur-xs lg:hidden"
        >
          {SECTION_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 shrink-0 items-center rounded-[calc(var(--radius)*0.5)] border border-hairline bg-surface px-3 font-mono text-xs text-ink hover:bg-subtle focus-visible:outline-2 focus-visible:outline-control"
            >
              {item.label}
            </a>
          ))}
          <Button
            type="button"
            size="sm"
            variant="default"
            className="shrink-0"
            onClick={() => setAutopsyOpen(true)}
          >
            Autopsy Drawer
          </Button>
        </nav>

        {/* Asymmetric 12-column editorial grid */}
        <div className="grid grid-cols-1 gap-y-[var(--section-gap)] py-6 md:py-10 lg:grid-cols-12 lg:items-start lg:gap-x-8 xl:gap-x-10">
          {/* Sticky left summary / verdict rail (4 cols) */}
          <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-8 lg:max-h-[calc(100dvh-4rem)] lg:overflow-y-auto">
            <HeroVerdictCard onOpenAutopsy={() => setAutopsyOpen(true)} />

            {/* Desktop rail jump list */}
            <nav
              aria-label="Desktop section navigation"
              className="hidden rounded-[var(--radius)] border border-hairline bg-surface p-4 shadow-card lg:block"
            >
              <div className="mb-2 font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
                Inspect Sections
              </div>
              <ul className="space-y-1">
                {SECTION_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="flex min-h-11 items-center justify-between rounded-[calc(var(--radius)*0.5)] px-3 font-sans text-sm text-ink-secondary transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-2 focus-visible:outline-control"
                    >
                      <span>{item.label}</span>
                      <span aria-hidden="true" className="font-mono text-xs text-ink-muted">
                        &darr;
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          {/* Wide right inspection column (8 cols) */}
          <div className="min-w-0 space-y-[var(--section-gap)] lg:col-span-8">
            <TokenSwatches />
            <TypographySpecimen />
            <SpacingRuler />
            <SurvivalCurvePlot />
            <PoolAutopsyDrawer
              open={autopsyOpen}
              onOpenChange={setAutopsyOpen}
            />
          </div>
        </div>
      </main>

      {/* Attribution & study boundary footer */}
      <footer className="mt-[var(--section-gap)] border-t border-hairline bg-canvas">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-[var(--page-gutter)] py-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://www.coingecko.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-sans text-xs font-medium text-ink-secondary underline decoration-hairline underline-offset-4 hover:text-ink"
            >
              Powered by Coingecko
            </a>
            <a
              href="https://github.com/Charles98-deg/long-tail-autopsy/blob/main/docs/METHODOLOGY.md"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center font-sans text-xs text-ink-secondary underline decoration-hairline underline-offset-4 hover:text-ink"
            >
              Pre-registered Methodology
            </a>
          </div>
          <p className="font-mono text-xs text-ink-muted">
            /design-system · Synthetic design fixture — not study data
          </p>
        </div>
      </footer>
    </div>
  );
}
