"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, PanelRight } from "lucide-react";
import { POOL_AUTOPSY_FIXTURE } from "@/lib/design-system-fixtures";
import { useMediaQuery } from "@/lib/use-media-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PoolAddress } from "@/components/ui/pool-address";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

interface PoolAutopsyDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function AutopsyBody({
  showOutsideBadge,
  onToggleOutsideBadge,
  copiedCitation,
  onCopyCitation,
}: {
  showOutsideBadge: boolean;
  onToggleOutsideBadge: () => void;
  copiedCitation: boolean;
  onCopyCitation: () => void;
}) {
  return (
    <div className="space-y-5 overflow-y-auto px-4 py-4 md:px-6">
      {/* Status badges & plain factual sentence */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="trending">{POOL_AUTOPSY_FIXTURE.statusLabel}</Badge>
          {showOutsideBadge && (
            <Badge variant="dashed">Outside main group</Badge>
          )}
          <Badge variant="neutral">Synthetic fixture</Badge>
        </div>
        <p className="font-sans text-sm leading-[1.55] text-ink">
          {POOL_AUTOPSY_FIXTURE.statusSentence}
        </p>
        {showOutsideBadge && (
          <p className="rounded-[calc(var(--radius)*0.5)] border border-dashed border-ink-muted bg-subtle/60 p-2.5 font-sans text-xs leading-[1.45] text-ink-secondary">
            {POOL_AUTOPSY_FIXTURE.outsideMainGroupReason}
          </p>
        )}
      </div>

      {/* 72-hour strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            72-Hour Poll Strip (L / L(t0))
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={onToggleOutsideBadge}
          >
            {showOutsideBadge ? "Hide w<0.8 badge" : "Preview w<0.8 badge"}
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {POOL_AUTOPSY_FIXTURE.pollStrip.map((poll) => (
            <div
              key={poll.window}
              className="rounded-[calc(var(--radius)*0.5)] border border-hairline bg-canvas p-2 text-center"
            >
              <div className="font-mono text-xs text-ink-muted">
                {poll.window}
              </div>
              <div className="tabular-data mt-1 text-xs font-medium text-ink">
                {poll.poolUsd}
              </div>
              <div className="tabular-data text-xs text-ink-secondary">
                {poll.ratioPct}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Dotted-leader ledger rows */}
      <div className="space-y-2 rounded-[calc(var(--radius)*0.65)] border border-hairline bg-canvas p-3.5">
        <div className="flex items-center gap-2 text-xs">
          <span className="shrink-0 font-sans text-ink-secondary">Pool address</span>
          <span
            aria-hidden="true"
            className="min-w-4 flex-1 border-b border-dotted border-ink-muted/60"
          />
          <PoolAddress address={POOL_AUTOPSY_FIXTURE.poolAddressFull} />
        </div>
        {[
          ["Entry UTC", POOL_AUTOPSY_FIXTURE.enteredAtUtc],
          ["Age at entry", POOL_AUTOPSY_FIXTURE.ageAtEntry],
          ["DEX · Rank", `${POOL_AUTOPSY_FIXTURE.dex} · ${POOL_AUTOPSY_FIXTURE.rankAtEntry}`],
          ["Pool share w", showOutsideBadge ? "0.62 (below 0.8)" : POOL_AUTOPSY_FIXTURE.wShare],
          ["Pool liquidity L", `${POOL_AUTOPSY_FIXTURE.entryLiquidity} -> ${POOL_AUTOPSY_FIXTURE.latestLiquidity}`],
          ["Token total T", `${POOL_AUTOPSY_FIXTURE.entryTokenTotal} -> ${POOL_AUTOPSY_FIXTURE.latestTokenTotal}`],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline gap-2 text-xs"
          >
            <span className="shrink-0 font-sans text-ink-secondary">{label}</span>
            <span
              aria-hidden="true"
              className="min-w-4 flex-1 border-b border-dotted border-ink-muted/60"
            />
            <span className="tabular-data shrink-0 font-medium text-ink">
              {value}
            </span>
          </div>
        ))}
      </div>

      {/* Citation block */}
      <div className="space-y-2 rounded-[calc(var(--radius)*0.65)] border border-hairline bg-subtle p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            Cite This Autopsy
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onCopyCitation}
          >
            {copiedCitation ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy citation
              </>
            )}
          </Button>
        </div>
        <p className="font-mono text-xs leading-[1.5] text-ink-secondary">
          {POOL_AUTOPSY_FIXTURE.citationText}
        </p>
      </div>
    </div>
  );
}

/** Responsive Pool Autopsy inspector: Vaul bottom drawer on mobile, side sheet or dialog on desktop. */
export function PoolAutopsyDrawer({
  open,
  onOpenChange,
}: PoolAutopsyDrawerProps) {
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [desktopVariant, setDesktopVariant] = useState<"sheet" | "dialog">("sheet");
  const [showOutsideBadge, setShowOutsideBadge] = useState(false);
  const [copiedCitation, setCopiedCitation] = useState(false);

  const handleCopyCitation = async () => {
    try {
      await navigator.clipboard.writeText(POOL_AUTOPSY_FIXTURE.citationText);
      setCopiedCitation(true);
      setTimeout(() => setCopiedCitation(false), 1500);
    } catch {
      // Ignore clipboard permission errors.
    }
  };

  return (
    <section
      id="drawer-prototype"
      aria-labelledby="drawer-proto-heading"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            05 · Responsive Detail Surface
          </p>
          <h2
            id="drawer-proto-heading"
            className="font-serif text-2xl leading-[1.15] tracking-[-0.01em] text-ink md:text-3xl"
          >
            Vaul Bottom Drawer &harr; Desktop Side Sheet
          </h2>
        </div>
        <Badge variant="control">
          {isDesktop ? `Desktop (${desktopVariant})` : "Mobile (Vaul bottom drawer)"}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sample Pool Autopsy Trigger</CardTitle>
          <p className="font-sans text-sm text-ink-secondary">
            Below <code className="font-mono text-xs">1024px</code> this opens as a thumb-friendly Vaul bottom drawer (<code className="font-mono text-xs">max-h-[85dvh]</code>). At <code className="font-mono text-xs">&gt;=1024px</code> it switches to a Radix slide-over side sheet (or centered dialog) so table rows stay visible and text remains selectable.
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="default"
            onClick={() => onOpenChange(true)}
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
            Open Pool Autopsy ({isDesktop ? desktopVariant : "Vaul drawer"})
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={desktopVariant === "sheet" ? "control" : "outline"}
              onClick={() => setDesktopVariant("sheet")}
            >
              Desktop: Side sheet
            </Button>
            <Button
              type="button"
              size="sm"
              variant={desktopVariant === "dialog" ? "control" : "outline"}
              onClick={() => setDesktopVariant("dialog")}
            >
              Desktop: Dialog
            </Button>
          </div>
        </CardContent>
      </Card>

      {isDesktop ? (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent variant={desktopVariant}>
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
                  Pool Autopsy
                </span>
                <PoolAddress address={POOL_AUTOPSY_FIXTURE.poolAddressFull} />
              </div>
              <DialogTitle>{POOL_AUTOPSY_FIXTURE.pairName}</DialogTitle>
              <DialogDescription>
                {POOL_AUTOPSY_FIXTURE.dex} · {POOL_AUTOPSY_FIXTURE.rankAtEntry}
              </DialogDescription>
            </DialogHeader>

            <AutopsyBody
              showOutsideBadge={showOutsideBadge}
              onToggleOutsideBadge={() => setShowOutsideBadge((v) => !v)}
              copiedCitation={copiedCitation}
              onCopyCitation={handleCopyCitation}
            />

            <DialogFooter>
              <Button asChild variant="outline" size="sm">
                <a
                  href={POOL_AUTOPSY_FIXTURE.solscanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Solscan
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </Button>
              <Button
                type="button"
                variant="subtle"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                Close panel
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={open} onOpenChange={onOpenChange}>
          <DrawerContent>
            <DrawerHeader className="border-b border-hairline">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
                  Pool Autopsy
                </span>
                <PoolAddress address={POOL_AUTOPSY_FIXTURE.poolAddressFull} />
              </div>
              <DrawerTitle>{POOL_AUTOPSY_FIXTURE.pairName}</DrawerTitle>
              <DrawerDescription>
                {POOL_AUTOPSY_FIXTURE.rankAtEntry}
              </DrawerDescription>
            </DrawerHeader>

            <AutopsyBody
              showOutsideBadge={showOutsideBadge}
              onToggleOutsideBadge={() => setShowOutsideBadge((v) => !v)}
              copiedCitation={copiedCitation}
              onCopyCitation={handleCopyCitation}
            />

            <DrawerFooter className="flex-row items-center justify-between">
              <Button asChild variant="outline" size="sm">
                <a
                  href={POOL_AUTOPSY_FIXTURE.solscanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Solscan
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </Button>
              <DrawerClose asChild>
                <Button type="button" variant="default" size="sm">
                  Done
                </Button>
              </DrawerClose>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      )}
    </section>
  );
}
