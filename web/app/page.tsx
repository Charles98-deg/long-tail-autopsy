import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="border-b border-hairline bg-editorial-wash py-8">
        <div className="mx-auto w-full max-w-7xl px-[var(--page-gutter)] space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
              TRENDING AUTOPSY · NEXT.JS SHELL
            </span>
            <Badge variant="neutral">Scaffold ready</Badge>
          </div>
          <h1 className="font-serif text-3xl leading-[1.1] tracking-[-0.015em] text-ink md:text-5xl">
            Solana Top 40 Liquidity Study
          </h1>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 items-start px-[var(--page-gutter)] py-10">
        <Card className="max-w-xl bg-verdict-gradient">
          <CardHeader>
            <CardTitle>Design System Inspection Route</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="font-sans text-[15px] leading-[1.55] text-ink-secondary md:text-base">
              Inspect color tokens, gradients, Instrument Serif + Inter + JetBrains Mono typography, spacing rulers, the Hero Verdict Card, Observable Plot survival curves, and the responsive Vaul/Dialog Pool Autopsy drawer.
            </p>
          </CardContent>
          <CardFooter>
            <Link
              href="/design-system"
              className="inline-flex min-h-11 items-center gap-2 rounded-[calc(var(--radius)*0.65)] border border-ink bg-ink px-4 py-2 font-sans text-sm font-medium text-surface transition-colors hover:bg-ink/90 focus-visible:outline-2 focus-visible:outline-control"
            >
              <span>Open /design-system</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </CardFooter>
        </Card>
      </main>

      <footer className="border-t border-hairline">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-[var(--page-gutter)] py-6">
          <a
            href="https://www.coingecko.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center font-sans text-xs font-medium text-ink-secondary underline decoration-hairline underline-offset-4 hover:text-ink"
          >
            Powered by Coingecko
          </a>
          <span className="font-mono text-xs text-ink-muted">
            Static snapshot routes live separately in site/
          </span>
        </div>
      </footer>
    </div>
  );
}
