"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { COLOR_TOKENS, type ColorTokenItem } from "@/lib/design-system-fixtures";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const GROUP_LABELS: Record<ColorTokenItem["group"], string> = {
  surface: "Surface Hierarchy (Archival Newsprint)",
  ink: "Ink Hierarchy",
  semantic: "Semantic Study Palette",
};

/** Interactive color token swatches and editorial gradient specimens with copy-to-clipboard. */
export function TokenSwatches() {
  const [copiedVar, setCopiedVar] = useState<string | null>(null);

  const handleCopy = async (token: ColorTokenItem) => {
    try {
      await navigator.clipboard.writeText(`${token.hex} (${token.cssVar})`);
      setCopiedVar(token.cssVar);
      setTimeout(() => {
        setCopiedVar((prev) => (prev === token.cssVar ? null : prev));
      }, 1500);
    } catch {
      // Clipboard may be unavailable in restricted contexts; ignore silently.
    }
  };

  const groups: ColorTokenItem["group"][] = ["surface", "ink", "semantic"];

  return (
    <section id="tokens" aria-labelledby="tokens-heading" className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline pb-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
            01 · Color &amp; Gradient Tokens
          </p>
          <h2
            id="tokens-heading"
            className="font-serif text-2xl leading-[1.15] tracking-[-0.01em] text-ink md:text-3xl"
          >
            Archival Newsprint Palette
          </h2>
        </div>
        <span className="font-mono text-xs text-ink-secondary">
          Tap any swatch to copy HEX + CSS variable
        </span>
      </div>

      <div className="space-y-6">
        {groups.map((group) => {
          const items = COLOR_TOKENS.filter((t) => t.group === group);
          return (
            <div key={group} className="space-y-3">
              <h3 className="font-sans text-sm font-medium text-ink-secondary">
                {GROUP_LABELS[group]}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((token) => {
                  const isCopied = copiedVar === token.cssVar;
                  return (
                    <button
                      key={token.cssVar}
                      type="button"
                      onClick={() => handleCopy(token)}
                      className="group flex min-h-11 w-full flex-col overflow-hidden rounded-[var(--radius)] border border-hairline bg-surface shadow-card text-left transition-colors hover:border-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-control cursor-pointer"
                    >
                      <div
                        className={cn(
                          "flex h-16 w-full items-end justify-between p-3",
                          token.sampleBgClass
                        )}
                      >
                        <span
                          className={cn(
                            "tabular-data text-xs font-medium",
                            token.sampleTextClass
                          )}
                        >
                          {token.hex}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-xs",
                            token.sampleTextClass
                          )}
                        >
                          {isCopied ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 opacity-75 group-hover:opacity-100" aria-hidden="true" />
                              Copy
                            </>
                          )}
                        </span>
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-1 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-sans text-sm font-medium text-ink">
                            {token.name}
                          </span>
                          <code className="font-mono text-xs text-ink-muted">
                            {token.cssVar}
                          </code>
                        </div>
                        <p className="font-sans text-xs leading-[1.4] text-ink-secondary">
                          {token.role}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Editorial Gradients */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="overflow-hidden bg-editorial-wash">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <code className="font-mono text-xs text-ink-secondary">
                .bg-editorial-wash
              </code>
              <Badge variant="neutral">Masthead gradient</Badge>
            </div>
            <CardTitle className="mt-1">180deg Top Paper Wash</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="font-sans text-sm leading-[1.5] text-ink-secondary">
              Transitions from{" "}
              <code className="font-mono text-xs text-ink">
                rgba(242, 239, 233, 0.85)
              </code>{" "}
              at the top edge into transparent{" "}
              <code className="font-mono text-xs text-ink">--canvas</code> so the
              archival header settles cleanly into the body flow.
            </p>
          </CardContent>
        </Card>

        <Card className="overflow-hidden bg-verdict-gradient">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <code className="font-mono text-xs text-trending">
                .bg-verdict-gradient
              </code>
              <Badge variant="trending">Verdict rail</Badge>
            </div>
            <CardTitle className="mt-1">135deg Verdict Tint</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="font-sans text-sm leading-[1.5] text-ink-secondary">
              Moves diagonally from{" "}
              <code className="font-mono text-xs text-ink">#FFFFFF</code> through{" "}
              <code className="font-mono text-xs text-ink">#FDF8F6</code> to{" "}
              <code className="font-mono text-xs text-ink">#FDF2F0</code>, giving
              the headline verdict card subtle warmth without sacrificing contrast.
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
